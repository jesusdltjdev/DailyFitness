"""Dev-only mutation testing of one pure-domain module (run on demand, never in CI).

Usage (from apps/api):
    uv run python scripts/mutation_domain.py <module> <pytest-target>... [--workers N] [--timeout S]

It mutates ``app/domain/<module>.py`` in memory (the file on disk is never touched), runs the given
pytest targets against each mutant inside a persistent worker process and prints the survivors.
Operators: comparison swaps, arithmetic swaps, and/or swap, ``not`` removal, ``if``/``while`` test
negation, integer/float +1, bool flip, string suffix. Docstrings, annotations, f-strings skipped.
"""

import argparse
import ast
import importlib.abc
import importlib.util
import io
import json
import subprocess
import sys
import threading
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType

DOMAIN = Path(__file__).resolve().parent.parent / "app" / "domain"

_SWAPS: dict[type, list[type]] = {
    ast.Eq: [ast.NotEq],
    ast.NotEq: [ast.Eq],
    ast.Lt: [ast.LtE, ast.GtE],
    ast.LtE: [ast.Lt, ast.Gt],
    ast.Gt: [ast.GtE, ast.LtE],
    ast.GtE: [ast.Gt, ast.Lt],
    ast.In: [ast.NotIn],
    ast.NotIn: [ast.In],
    ast.Is: [ast.IsNot],
    ast.IsNot: [ast.Is],
    ast.Add: [ast.Sub],
    ast.Sub: [ast.Add],
    ast.Mult: [ast.Div],
    ast.Div: [ast.Mult],
    ast.FloorDiv: [ast.Mult],
    ast.Mod: [ast.Mult],
    ast.Pow: [ast.Mult],
    ast.And: [ast.Or],
    ast.Or: [ast.And],
}


@dataclass(frozen=True)
class Mutant:
    index: int
    line: int
    description: str


class _Mutator(ast.NodeTransformer):
    """Counts mutation sites; applies the one whose number equals ``target``."""

    def __init__(self, target: int | None) -> None:
        self.target = target
        self.count = 0
        self.sites: list[tuple[int, str]] = []

    def _site(self, node: ast.AST, description: str) -> bool:
        """Register a site; True when this is the one to apply."""
        number = self.count
        self.count += 1
        self.sites.append((getattr(node, "lineno", 0), description))
        return number == self.target

    def visit_JoinedStr(self, node: ast.JoinedStr) -> ast.AST:
        return node

    def visit_arg(self, node: ast.arg) -> ast.AST:
        return node

    def visit_AnnAssign(self, node: ast.AnnAssign) -> ast.AST:
        if node.value is not None:
            node.value = self.visit(node.value)
        return node

    def visit_Expr(self, node: ast.Expr) -> ast.AST:
        if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
            return node
        return self.generic_visit(node)

    def visit_Subscript(self, node: ast.Subscript) -> ast.AST:
        if isinstance(node.value, ast.Name) and node.value.id in {"Literal", "Annotated"}:
            return node
        return self.generic_visit(node)

    def visit_Compare(self, node: ast.Compare) -> ast.AST:
        self.generic_visit(node)
        for i, op in enumerate(node.ops):
            for new in _SWAPS.get(type(op), []):
                if self._site(node, f"{type(op).__name__}->{new.__name__}"):
                    node.ops[i] = new()
        return node

    def visit_BinOp(self, node: ast.BinOp) -> ast.AST:
        self.generic_visit(node)
        for new in _SWAPS.get(type(node.op), []):
            if self._site(node, f"{type(node.op).__name__}->{new.__name__}"):
                node.op = new()
        return node

    def visit_AugAssign(self, node: ast.AugAssign) -> ast.AST:
        self.generic_visit(node)
        for new in _SWAPS.get(type(node.op), []):
            if self._site(node, f"aug {type(node.op).__name__}->{new.__name__}"):
                node.op = new()
        return node

    def visit_BoolOp(self, node: ast.BoolOp) -> ast.AST:
        self.generic_visit(node)
        for new in _SWAPS[type(node.op)]:
            if self._site(node, f"{type(node.op).__name__}->{new.__name__}"):
                node.op = new()
        return node

    def visit_UnaryOp(self, node: ast.UnaryOp) -> ast.AST:
        self.generic_visit(node)
        if isinstance(node.op, ast.Not) and self._site(node, "remove not"):
            return node.operand
        return node

    def _negate_test(self, node: ast.If | ast.While | ast.IfExp) -> None:
        if self._site(node, "negate condition"):
            node.test = ast.UnaryOp(op=ast.Not(), operand=node.test)

    def visit_If(self, node: ast.If) -> ast.AST:
        self.generic_visit(node)
        self._negate_test(node)
        return node

    def visit_While(self, node: ast.While) -> ast.AST:
        self.generic_visit(node)
        self._negate_test(node)
        return node

    def visit_IfExp(self, node: ast.IfExp) -> ast.AST:
        self.generic_visit(node)
        self._negate_test(node)
        return node

    def visit_Constant(self, node: ast.Constant) -> ast.AST:
        value = node.value
        if isinstance(value, bool):
            if self._site(node, f"{value}->{not value}"):
                return ast.copy_location(ast.Constant(value=not value), node)
        elif isinstance(value, int | float):
            if self._site(node, f"{value}->{value + 1}"):
                return ast.copy_location(ast.Constant(value=value + 1), node)
        elif isinstance(value, str) and self._site(node, f"{value!r}->{value + 'X'!r}"):
            return ast.copy_location(ast.Constant(value=value + "X"), node)
        return node


def _parse(module: str) -> ast.Module:
    return ast.parse((DOMAIN / f"{module}.py").read_text(encoding="utf-8"))


def list_mutants(module: str) -> list[Mutant]:
    mutator = _Mutator(target=None)
    mutator.visit(_parse(module))
    return [Mutant(i, line, text) for i, (line, text) in enumerate(mutator.sites)]


def mutated_code(module: str, index: int) -> object:
    tree = _parse(module)
    _Mutator(target=index).visit(tree)
    ast.fix_missing_locations(tree)
    return compile(tree, str(DOMAIN / f"{module}.py"), "exec")


class _MutantLoader(importlib.abc.Loader):
    def __init__(self, code: object) -> None:
        self._code = code

    def create_module(self, spec: object) -> ModuleType | None:
        return None

    def exec_module(self, module: ModuleType) -> None:
        exec(self._code, module.__dict__)  # noqa: S102 - dev-only mutation harness


class _MutantFinder(importlib.abc.MetaPathFinder):
    def __init__(self, fullname: str, code: object) -> None:
        self._fullname = fullname
        self._code = code

    def find_spec(self, fullname: str, path: object, target: object = None):
        if fullname != self._fullname:
            return None
        return importlib.util.spec_from_loader(fullname, _MutantLoader(self._code))


def _purge() -> None:
    """Forget every apps/api module (app, tests, conftest) so mutants re-import cleanly."""
    root = str(DOMAIN.parent.parent)
    stale = [
        n
        for n, mod in sys.modules.items()
        if n == "app"
        or n.startswith("app.")
        or str(getattr(mod, "__file__", None) or "").startswith(root)
    ]
    for name in stale:
        if "scripts" not in name and name != "mutation_domain":
            del sys.modules[name]


def run_pytest(args: list[str], module: str, index: int | None) -> int:
    import pytest

    _purge()
    finder = None
    if index is not None:
        finder = _MutantFinder(f"app.domain.{module}", mutated_code(module, index))
        sys.meta_path.insert(0, finder)
    try:
        with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            return int(pytest.main(["-x", "-q", "-p", "no:cacheprovider", "-W", "ignore", *args]))
    finally:
        if finder is not None:
            sys.meta_path.remove(finder)


def worker(module: str, args: list[str]) -> None:
    sys.path.insert(0, str(DOMAIN.parent.parent))
    for line in sys.stdin:
        index = int(line)
        code = run_pytest(args, module, None if index < 0 else index)
        sys.__stdout__.write(json.dumps({"index": index, "rc": code}) + "\n")
        sys.__stdout__.flush()


def _spawn(module: str, args: list[str]) -> subprocess.Popen[str]:
    cmd = [sys.executable, __file__, "--worker", module, *args]
    cwd = DOMAIN.parent.parent
    return subprocess.Popen(
        cmd, cwd=cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1
    )


def _ask(proc: subprocess.Popen[str], index: int, timeout: float) -> int | None:
    """Return the pytest exit code, or None when the worker timed out (and was killed)."""
    result: list[int] = []

    def read() -> None:
        proc.stdin.write(f"{index}\n")
        proc.stdin.flush()
        line = proc.stdout.readline()
        if line:
            result.append(json.loads(line)["rc"])

    thread = threading.Thread(target=read, daemon=True)
    thread.start()
    thread.join(timeout)
    if result:
        return result[0]
    proc.kill()
    return None


RECYCLE_EVERY = (
    20  # fresh worker process now and then: Hypothesis can crash after many in-process runs
)


def _run_slice(
    module: str, args: list[str], indexes: list[int], timeout: float, out: dict[int, str]
) -> None:
    proc = _spawn(module, args)
    for done, index in enumerate(indexes):
        if done and done % RECYCLE_EVERY == 0:
            proc.kill()
            proc = _spawn(module, args)
        rc = _ask(proc, index, timeout)
        if rc is None:  # crash or hang: retry once in a fresh worker before calling it a timeout
            proc = _spawn(module, args)
            rc = _ask(proc, index, timeout)
        if rc is None:
            out[index] = "timeout"
            proc = _spawn(module, args)
        else:
            out[index] = "survived" if rc == 0 else ("killed" if rc == 1 else f"error{rc}")
    proc.kill()


def main() -> None:
    if sys.argv[1] == "--worker":
        worker(sys.argv[2], sys.argv[3:])
        return
    parser = argparse.ArgumentParser()
    parser.add_argument("module")
    parser.add_argument("targets", nargs="+")
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--timeout", type=float, default=60.0)
    ns = parser.parse_args()
    baseline = _spawn(ns.module, ns.targets)
    if _ask(baseline, -1, ns.timeout) != 0:
        sys.exit("baseline (unmutated) run is not green")
    baseline.kill()
    mutants = list_mutants(ns.module)
    outcomes: dict[int, str] = {}
    slices = [[m.index for m in mutants][i :: ns.workers] for i in range(ns.workers)]
    threads = [
        threading.Thread(
            target=_run_slice, args=(ns.module, ns.targets, part, ns.timeout, outcomes)
        )
        for part in slices
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    source = (DOMAIN / f"{ns.module}.py").read_text(encoding="utf-8").splitlines()
    survivors = [m for m in mutants if outcomes.get(m.index) == "survived"]
    for m in survivors:
        print(f"SURVIVED #{m.index} line {m.line}: {m.description} | {source[m.line - 1].strip()}")
    errors = sum(1 for v in outcomes.values() if (v.startswith("error") or v == "timeout"))
    killed = sum(1 for v in outcomes.values() if v != "survived")
    print(
        f"{ns.module}: {killed}/{len(mutants)} killed, "
        f"score {100 * killed / max(len(mutants), 1):.1f}% ({errors} errored)"
    )


if __name__ == "__main__":
    main()
