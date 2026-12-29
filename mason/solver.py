from __future__ import annotations
from abc import ABC
import itertools
import networkx as nx
import sympy as sp
from .typing_defs import *

class BaseSFGSolver(ABC):
    """
    Base Signal Flow Graph Solver

    This base class provides the common graph operations and Mason gain
    formula machinery shared by concrete solvers such as SISO and MIMO
    variants.

    The graph is internally represented as a directed graph (DiGraph),
    where:
        - Nodes represent system variables
        - Edges represent signal flow with associated gains

    Key Capabilities
    ----------------
    - Compute forward path gains
    - Detect all simple loops
    - Identify non-touching loop combinations
    - Construct system determinant (Δ)
    - Compute cofactor determinants (Δ_k)
    - Derive overall transfer function symbolically

    Notes
    -----
    - Gains are internally converted to SymPy expressions
    - Loop enumeration is combinatorial (may not scale for large graphs)
    - Designed for symbolic analysis rather than real-time computation
    """
    def __init__(self):
        self.G = nx.DiGraph()
        self.source = None
        self.sink = None

    def add_edge(self, u, v, gain):
        """
        Add an edge from u to v with the given gain.

        The gain can be a SymPy symbol, an expression or a string such as
        'G1', '-H1' or 'G2*H3'.
        """
        self.G.add_edge(u, v, gain=sp.sympify(gain))

    def add_edges_from(self, edge_list):
        """
        Add each (u, v, gain) tuple in edge_list to the graph.
        """
        for u, v, gain in edge_list:
            self.add_edge(u, v, gain)

    def path_gain(self, path):
        """
        Multiply the edge gains along a forward path given as [n0, n1, n2, ...].
        """
        gain = sp.Integer(1)
        for i in range(len(path) - 1):
            gain *= self.G[path[i]][path[i + 1]]["gain"]
        return sp.simplify(gain)

    def loop_gain(self, cycle):
        """
        Compute the loop gain, including the edge back to the first node.

        NetworkX represents a cycle as [a, b, c]. The product must include
        all three edges a -> b, b -> c and c -> a.
        """
        gain = sp.Integer(1)
        n = len(cycle)
        for i in range(n):
            u = cycle[i]
            v = cycle[(i + 1) % n]
            gain *= self.G[u][v]["gain"]
        return sp.simplify(gain)

    def forward_paths(self, source, sink):
        """
        Return all simple forward paths from source to sink.

        A forward path in Mason's formula visits each node at most once.
        """
        return list(nx.all_simple_paths(self.G, source=source, target=sink))

    def loops(self):
        """
        Return all simple cycles in the graph.
        """
        return list(nx.simple_cycles(self.G))

    @staticmethod
    def non_touching(loop_group):
        """
        Return True if no two loops in the group share a node.
        """
        node_sets = [set(loop) for loop in loop_group]
        for i in range(len(node_sets)):
            for j in range(i + 1, len(node_sets)):
                if node_sets[i] & node_sets[j]:
                    return False
        return True

    def non_touching_loop_groups(self, loops):
        """
        Enumerate groups of two or more pairwise non-touching loops.

        The result maps each group size to a list of loop tuples.
        {
            2: [(loop1, loop2), ...],
            3: [(loop1, loop2, loop3), ...],
            ...
        }
        """
        result = {}
        n = len(loops)
        for r in range(2, n + 1):
            groups = []
            for comb in itertools.combinations(loops, r):
                if self.non_touching(comb):
                    groups.append(comb)
            if groups:
                result[r] = groups
        return result

    def delta_from_loops(self, loops):
        """
        Compute the system determinant Δ from the given loops.

        Δ = 1 - ΣLi + ΣLiLj - ΣLiLjLk + ...

        Each product of two or more loop gains must involve only pairwise
        non-touching loops.
        """
        delta = sp.Integer(1)
        single_sum = sum((self.loop_gain(loop) for loop in loops), sp.Integer(0))
        delta -= single_sum

        nt_groups = self.non_touching_loop_groups(loops)
        for r, groups in nt_groups.items():
            term_sum = sp.Integer(0)
            for group in groups:
                prod = sp.Integer(1)
                # Each group contributes one product of loop gains to Δ.
                for loop in group:
                    prod *= self.loop_gain(loop)
                term_sum += prod
            delta = delta + term_sum if r % 2 == 0 else delta - term_sum

        return sp.simplify(delta)

    def touching_path(self, loop: Loop, path: Path) -> bool:
        """
        Return True if the loop and the forward path share at least one node.
        """
        return bool(set(loop) & set(path))

    def delta_k(self, path: Path, all_loops: List[Loop]) -> Gain:
        """
        Compute the cofactor Δ_k for the k-th forward path.

        Exclude every loop that touches the path before computing Δ.
        """
        untouched_loops = [loop for loop in all_loops if not self.touching_path(loop, path)]
        return self.delta_from_loops(untouched_loops)

    def delta_k_info(self, path: Path, all_loops: List[Loop]) -> Dict[str, Any]:
        """
        Describe which loops contribute to the path cofactor Δ_k.

        loops_used lists the indices in all_loops of loops that avoid the path.
        non_touching_groups uses the same indices to identify combinations
        of those loops that are pairwise non-touching.
        """
        untouched_indices = []
        untouched_loops = []

        for idx, loop in enumerate(all_loops):
            if not self.touching_path(loop, path):
                untouched_indices.append(idx)
                untouched_loops.append(loop)

        nt_groups_raw = self.non_touching_loop_groups(untouched_loops)

        # Map indices in the filtered list back to indices in all_loops.
        local_to_global = {
            local_idx: global_idx
            for local_idx, global_idx in enumerate(untouched_indices)
        }

        nt_groups_idx: Dict[int, List[List[int]]] = {}
        for r, groups in nt_groups_raw.items():
            mapped_groups = []
            for group in groups:
                mapped = []
                for loop in group:
                    local_idx = untouched_loops.index(loop)
                    mapped.append(local_to_global[local_idx])
                mapped_groups.append(mapped)
            nt_groups_idx[r] = mapped_groups

        return {
            "loops_used": untouched_indices,
            "non_touching_groups": nt_groups_idx,
        }

    def load_from_dict(self, data):
        self.G.clear()
        for u, v, gain in data["edges"]:
            self.add_edge(u, v, gain)
        self.source = data.get("source")
        self.sink = data.get("sink")

    def transfer_function(
        self,
        source: Node,
        sink: Node,
        expand_result: bool = False,
    ) -> Tuple[Gain, Dict[str, Any]]:
        """
        Return the transfer function T = Σ(Pk * Δk) / Δ and its derivation.

        The accompanying dictionary records the forward paths, loops and
        terms that contribute to the system determinant Δ.
        """
        paths = self.forward_paths(source, sink)
        loops = self.loops()

        if not paths:
            raise ValueError(f"No forward path exists from {source} to {sink}.")

        delta = self.delta_from_loops(loops)
        nt_groups = self.non_touching_loop_groups(loops)

        delta_info = {
            "single_loops": [
                {
                    "loop": loop,
                    "gain": self.loop_gain(loop),
                }
                for loop in loops
            ],
            "non_touching_groups": {
                r: [
                    {
                        "loops": list(group),
                        "gain_product": sp.simplify(
                            sp.prod(self.loop_gain(loop) for loop in group)
                        ),
                    }
                    for group in groups
                ]
                for r, groups in nt_groups.items()
            },
        }

        numerator = sp.Integer(0)
        path_data = []
        for path in paths:
            pk = self.path_gain(path)
            dk = self.delta_k(path, loops)
            dk_info = self.delta_k_info(path, loops)

            numerator += pk * dk  # type: ignore[operator]
            path_data.append(
                {
                    "path": path,
                    "P": sp.simplify(pk),
                    "Delta_k": sp.simplify(dk),
                    "Delta_k_info": dk_info,
                }
            )

        T = sp.simplify(sp.together(numerator / delta))  # type: ignore[operator]
        if expand_result:
            T = sp.expand(T)

        debug_info = {
            "forward_paths": path_data,
            "loops": [{"loop": loop, "gain": self.loop_gain(loop)} for loop in loops],
            "Delta": sp.simplify(delta),
            "Delta_info": delta_info,
            "TransferFunction": T,
        }
        return T, debug_info

    def solve(self, expand_result: bool = False) -> Tuple[Gain, Dict[str, Any]]:
        if self.source is None or self.sink is None:
            raise ValueError("Call load_from_dict() with both 'source' and 'sink' before solving.")
        return self.transfer_function(self.source, self.sink, expand_result=expand_result)

class MasonSolver(BaseSFGSolver):
    """
    SISO Mason Gain Formula Solver

    This class implements a symbolic solver for signal flow graphs based
    on Mason’s Gain Formula for single-input single-output (SISO) systems.

    The graph is internally represented as a directed graph (DiGraph),
    where:
        - Nodes represent system variables
        - Edges represent signal flow with associated gains

    Key Capabilities
    ----------------
    - Compute forward path gains
    - Detect all simple loops
    - Identify non-touching loop combinations
    - Construct system determinant (Δ)
    - Compute cofactor determinants (Δ_k)
    - Derive overall transfer function symbolically

    Input Format
    ------------
    The system can be defined using a dictionary:

        data = {
            "edges": [(u, v, gain), ...],
            "source": "input_node",
            "sink": "output_node"
        }

    where:
        u, v   : node names (str)
        gain   : str or sympy.Expr

    Example
    -------
        solver = SISOMasonSolver()
        solver.load_from_dict(data)
        T, info = solver.solve()

    Notes
    -----
    - Gains are internally converted to SymPy expressions
    - Loop enumeration is combinatorial (may not scale for large graphs)
    - Designed for symbolic analysis rather than real-time computation

    """
    def __init__(self):
        super().__init__()

    def transfer_function(
        self,
        source: Node,
        sink: Node,
        expand_result: bool = False
    ) -> Tuple[Gain, Dict]:
        """
        Return the transfer function T = Σ(Pk * Δk) / Δ and its derivation.

        The accompanying dictionary records the forward paths, loops and
        terms that contribute to the system determinant Δ.
        """
        return super().transfer_function(source, sink, expand_result=expand_result)
    
    def load_from_dict(self, data: dict) -> None:
        """
        Load the SISO graph and its default input and output nodes.

        data["edges"] contains (u, v, gain) tuples. The keys "source" and
        "sink" identify the input and output nodes, respectively.
        """
        super().load_from_dict(data)

    def disturbance_transfer_function(
        self,
        disturbance: Node,
        output: Node,
        expand_result: bool = False
    ) -> Tuple[Gain, Dict]:
        # Treat the disturbance node as the input to Mason's formula.
        return self.transfer_function(disturbance, output, expand_result=expand_result)
    
    def solve(self, expand_result: bool = False) -> Tuple[Gain, Dict]:
        """
        Solve for the default source and sink set by load_from_dict.
        """
        return super().solve(expand_result=expand_result)
        
class ShannonHappSolver(BaseSFGSolver):
    """
    Solve a SISO signal flow graph using the Shannon-Happ method.

    1. Close the graph with an edge of gain 1/T from sink to source.
    2. Enumerate the simple loops in the closed graph.
    3. Form the characteristic equation
           1 - ΣLi + ΣLiLj - ΣLiLjLk + ... = 0
       using only pairwise non-touching loops in each product.
    4. Solve for the transfer function T.
    """

    def closed_loop_expression(
        self,
        source: str,
        sink: str,
        T_symbol: str = "T",
    ) -> tuple[sp.Expr, sp.Symbol, list[list[str]], dict[str, Any]]:
        """
        Build the characteristic expression for the closed graph.

        Return (expr, T, closed_loops, debug_info). The equation expr = 0
        determines the transfer function T. The last two items contain the
        simple loops of the closed graph and the details of the derivation.
        """
        T = sp.Symbol(T_symbol)

        # A temporary closing edge would overwrite an existing edge in a DiGraph.
        if self.G.has_edge(sink, source):
            raise ValueError(
                f"The graph already contains an edge from {sink} to {source}. "
                f"Adding the Shannon-Happ feedback edge with gain 1/{T_symbol} would overwrite it. "
                "Use Mason's formula for this graph."
            )

        self.add_edge(sink, source, 1 / T)

        try:
            closed_loops = self.loops()
            expr = self.delta_from_loops(closed_loops)

            nt_groups = self.non_touching_loop_groups(closed_loops)

            debug_info = {
                "T_symbol": T,
                "closed_edge": {
                    "from": sink,
                    "to": source,
                    "gain": sp.simplify(1 / T),
                },
                "closed_loops": [
                    {
                        "loop": loop,
                        "gain": self.loop_gain(loop),
                    }
                    for loop in closed_loops
                ],
                "non_touching_groups": {
                    r: [
                        {
                            "loops": list(group),
                            "gain_product": sp.simplify(
                                sp.prod(self.loop_gain(loop) for loop in group)
                            ),
                        }
                        for group in groups
                    ]
                    for r, groups in nt_groups.items()
                },
                "characteristic_expression": sp.simplify(expr),
            }

        finally:
            # Remove the temporary edge even if the calculation fails.
            self.G.remove_edge(sink, source)

        return sp.simplify(expr), T, closed_loops, debug_info

    def transfer_function(
        self,
        source: str,
        sink: str,
        expand_result: bool = False,
        T_symbol: str = "T",
        pick_physical: bool = True,
    ) -> tuple[sp.Expr, dict[str, Any]]:
        """
        Compute the transfer function T from source to sink.

        Parameters
        ----------
        source : str
            Input node.
        sink : str
            Output node.
        expand_result : bool, optional
            Expand the final symbolic expression.
        T_symbol : str, optional
            Name of the unknown transfer function in the characteristic equation.
        pick_physical : bool, optional
            Prefer solutions that no longer depend on T, then minimize the
            operation count. If False, use the first solution.

        Returns
        -------
        T_expr : sympy.Expr
            The transfer function.
        debug_info : dict
            The paths, loops, characteristic equation and candidate solutions.
        """
        # Check reachability before adding the closing edge.
        paths = self.forward_paths(source, sink)
        if not paths:
            raise ValueError(f"No forward path exists from {source} to {sink}.")

        expr, T, closed_loops, debug_info = self.closed_loop_expression(
            source=source,
            sink=sink,
            T_symbol=T_symbol,
        )

        eq = sp.Eq(expr, 0)
        sols = sp.solve(eq, T)

        if not sols:
            raise ValueError("Could not solve the Shannon-Happ equation for the transfer function.")

        # The characteristic equation usually has a unique solution.
        T_expr: Optional[sp.Expr] = None

        if len(sols) == 1:
            T_expr = sp.simplify(sols[0])
        else:
            # Simplify each candidate before comparing the solution branches.
            simplified_sols = [sp.simplify(sol) for sol in sols]

            if pick_physical:
                candidates = []
                for sol in simplified_sols:
                    # Prefer explicit solutions with no remaining dependence on T.
                    if T not in sol.free_symbols:
                        candidates.append(sol)

                if candidates:
                    # Select the expression with the fewest operations.
                    T_expr = min(candidates, key=sp.count_ops)
                else:
                    T_expr = min(simplified_sols, key=sp.count_ops)
            else:
                T_expr = simplified_sols[0]

        if T_expr is None:
            raise ValueError("No valid transfer function expression was found.")

        T_expr = sp.simplify(sp.together(T_expr))
        if expand_result:
            T_expr = sp.expand(T_expr)

        debug_info.update(
            {
                "forward_paths": [
                    {
                        "path": path,
                        "gain": self.path_gain(path),
                    }
                    for path in paths
                ],
                "characteristic_equation": eq,
                "solutions": sols,
                "TransferFunction": T_expr,
            }
        )

        return T_expr, debug_info # type: ignore

    def solve(
        self,
        expand_result: bool = False,
        T_symbol: str = "T",
        pick_physical: bool = True,
    ) -> tuple[sp.Expr, dict[str, Any]]:
        """
        Solve for the default source and sink set by load_from_dict.
        """
        if self.source is None or self.sink is None:
            raise ValueError("Call load_from_dict() with both 'source' and 'sink' before solving.")

        return self.transfer_function(
            self.source,
            self.sink,
            expand_result=expand_result,
            T_symbol=T_symbol,
            pick_physical=pick_physical,
        )

# =========================
# MIMO wrapper
# =========================
class MIMOSFGSolver:
    """
    MIMO wrapper based on entry-wise SISO solving.

    For each (sink_i, source_j), solve:
        G_ij = Y_i / U_j
    then assemble the transfer matrix.

    Default backend is SISOMasonSolver.
    You can also pass SISOShannonHappSolver.
    """

    def __init__(
        self,
        entry_solver_cls: type[BaseSFGSolver] = MasonSolver,
    ) -> None:
        self.entry_solver_cls = entry_solver_cls
        self.data: Optional[dict] = None
        self.sources: List[Node] = []
        self.sinks: List[Node] = []

    def load_from_dict(self, data: dict) -> None:
        """
        Expected format:
            {
                "edges": [(u, v, gain), ...],
                "sources": ["R1", "R2", ...],
                "sinks": ["C1", "C2", ...]
            }

        Compatible with SISO style too:
            {
                "edges": [...],
                "source": "R",
                "sink": "C"
            }
        """
        if "edges" not in data:
            raise ValueError("The graph data must include an 'edges' key.")

        self.data = {
            "edges": list(data["edges"]),
        }

        self.sources = list(data.get("sources", []))
        self.sinks = list(data.get("sinks", []))

        if not self.sources and "source" in data:
            self.sources = [data["source"]]

        if not self.sinks and "sink" in data:
            self.sinks = [data["sink"]]

    def transfer_function(
        self,
        source: Node,
        sink: Node,
        expand_result: bool = False,
        **kwargs: Any,
    ) -> TransferResult:
        if self.data is None:
            raise ValueError("Call load_from_dict() to load the graph before solving.")

        solver = self.entry_solver_cls()
        solver.load_from_dict(
            {
                "edges": list(self.data["edges"]),
                "source": source,
                "sink": sink,
            }
        )
        return solver.transfer_function(
            source,
            sink,
            expand_result=expand_result,
            **kwargs,
        )

    def transfer_matrix(
        self,
        sources: Optional[List[Node]] = None,
        sinks: Optional[List[Node]] = None,
        expand_result: bool = False,
        **kwargs: Any,
    ) -> tuple[sp.Matrix, Dict[str, Any]]:
        if self.data is None:
            raise ValueError("Call load_from_dict() to load the graph before solving.")

        srcs = list(sources) if sources is not None else list(self.sources)
        snks = list(sinks) if sinks is not None else list(self.sinks)

        if not srcs or not snks:
            raise ValueError(
                "Specify 'sources' and 'sinks' in the graph data or pass them directly to transfer_matrix()."
            )

        M = sp.MutableDenseMatrix.zeros(len(snks), len(srcs))
        entry_info: Dict[Tuple[Node, Node], Dict[str, Any]] = {}

        for i, sink in enumerate(snks):
            for j, source in enumerate(srcs):
                Tij, info = self.transfer_function(
                    source=source,
                    sink=sink,
                    expand_result=expand_result,
                    **kwargs,
                )
                M[i, j] = Tij
                entry_info[(sink, source)] = info

        G = sp.Matrix(M)
        matrix_info = {
            "method": self.entry_solver_cls.__name__,
            "sources": srcs,
            "sinks": snks,
            "transfer_matrix": G,
            "entry_info": entry_info,
        }
        return G, matrix_info

    def solve(
        self,
        expand_result: bool = False,
        **kwargs: Any,
    ) -> tuple[sp.Matrix, Dict[str, Any]]:
        return self.transfer_matrix(
            expand_result=expand_result,
            **kwargs,
        )