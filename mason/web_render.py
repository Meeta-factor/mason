from __future__ import annotations

from typing import Any, Dict, List

import sympy as sp


LatexBlock = Dict[str, str]


def latex_escape_text(text: str) -> str:
    """
    Escape special characters for LaTeX text mode.
    """
    replacements = {
        "\\": r"\textbackslash{}",
        "_": r"\_",
        "%": r"\%",
        "&": r"\&",
        "#": r"\#",
        "$": r"\$",
        "{": r"\{",
        "}": r"\}",
    }

    result = str(text)

    for old, new in replacements.items():
        result = result.replace(old, new)

    return result


def latex_node(name: Any) -> str:
    """
    Render node name safely in LaTeX.

    Example:
        C1 -> \\mathrm{C1}
        R2 -> \\mathrm{R2}
        theta_ref -> \\mathrm{theta\\_ref}
    """
    return rf"\mathrm{{{latex_escape_text(str(name))}}}"


def path_to_latex(path: List[Any]) -> str:
    return r" \rightarrow ".join(latex_node(node) for node in path)


def loop_to_latex(loop: List[Any]) -> str:
    nodes = list(loop)

    if not nodes:
        return ""

    closed_loop = nodes + [nodes[0]]
    return r" \rightarrow ".join(latex_node(node) for node in closed_loop)


def render_mason_blocks(info: Dict[str, Any]) -> List[LatexBlock]:
    """
    Convert Mason debug info into clean LaTeX blocks.

    Return format:
        {
            "section": "Loops",
            "latex": "..."
        }

    Design rule:
    - one formula per line
    - path and gain are separated
    - app.py decides left alignment
    """
    blocks: List[LatexBlock] = []

    # =========================
    # Loops
    # =========================

    loops = info.get("loops", [])

    if not loops:
        blocks.append(
            {
                "section": "Loops",
                "latex": r"\text{No loops found.}",
            }
        )

    for i, loop_info in enumerate(loops, 1):
        loop_str = loop_to_latex(loop_info["loop"])
        gain = sp.latex(loop_info["gain"])

        blocks.append(
            {
                "section": "Loops",
                "latex": rf"L_{{{i}}}: {loop_str}",
            }
        )

        blocks.append(
            {
                "section": "Loops",
                "latex": rf"L_{{{i}}} = {gain}",
            }
        )

    # =========================
    # Forward Paths
    # =========================

    paths = info.get("forward_paths", [])

    if not paths:
        blocks.append(
            {
                "section": "Forward Paths",
                "latex": r"\text{No forward paths found.}",
            }
        )

    for i, path_info in enumerate(paths, 1):
        path_str = path_to_latex(path_info["path"])

        if "P" in path_info:
            path_gain = sp.latex(path_info["P"])
        elif "gain" in path_info:
            path_gain = sp.latex(path_info["gain"])
        else:
            path_gain = "?"

        blocks.append(
            {
                "section": "Forward Paths",
                "latex": rf"P_{{{i}}}: {path_str}",
            }
        )

        blocks.append(
            {
                "section": "Forward Paths",
                "latex": rf"P_{{{i}}} = {path_gain}",
            }
        )

        if "Delta_k" in path_info:
            delta_k = sp.latex(path_info["Delta_k"])

            blocks.append(
                {
                    "section": "Path Cofactors",
                    "latex": rf"\Delta_{{{i}}} = {delta_k}",
                }
            )

    # =========================
    # System Determinant
    # =========================

    if "Delta" in info:
        blocks.append(
            {
                "section": "System Determinant",
                "latex": rf"\Delta = {sp.latex(info['Delta'])}",
            }
        )


    return blocks


def render_shannon_blocks(info: Dict[str, Any]) -> List[LatexBlock]:
    """
    Convert Shannon-Happ debug info into clean LaTeX blocks.

    Same display rule:
    - one formula per line
    - path and gain are separated
    """
    blocks: List[LatexBlock] = []

    # =========================
    # Closed Graph Loops
    # =========================

    closed_loops = info.get("closed_loops", [])

    if not closed_loops:
        blocks.append(
            {
                "section": "Closed Graph Loops",
                "latex": r"\text{No closed loops found.}",
            }
        )

    for i, loop_info in enumerate(closed_loops, 1):
        loop_str = loop_to_latex(loop_info["loop"])
        gain = sp.latex(loop_info["gain"])

        blocks.append(
            {
                "section": "Closed Graph Loops",
                "latex": rf"L_{{{i}}}: {loop_str}",
            }
        )

        blocks.append(
            {
                "section": "Closed Graph Loops",
                "latex": rf"L_{{{i}}} = {gain}",
            }
        )

    # =========================
    # Original Forward Paths
    # =========================

    forward_paths = info.get("forward_paths", [])

    if forward_paths:
        for i, path_info in enumerate(forward_paths, 1):
            path_str = path_to_latex(path_info["path"])

            if "gain" in path_info:
                gain = sp.latex(path_info["gain"])
            elif "P" in path_info:
                gain = sp.latex(path_info["P"])
            else:
                gain = "?"

            blocks.append(
                {
                    "section": "Original Forward Paths",
                    "latex": rf"P_{{{i}}}: {path_str}",
                }
            )

            blocks.append(
                {
                    "section": "Original Forward Paths",
                    "latex": rf"P_{{{i}}} = {gain}",
                }
            )

    # =========================
    # Characteristic Equation
    # =========================

    if "characteristic_equation" in info:
        blocks.append(
            {
                "section": "Characteristic Equation",
                "latex": sp.latex(info["characteristic_equation"]),
            }
        )

    return blocks


def render_mimo_summary(info: Dict[str, Any]) -> LatexBlock:
    return {
        "section": "Transfer Matrix",
        "latex": rf"G(s) = {sp.latex(info['transfer_matrix'])}",
    }


def get_mimo_entry_info(
    info: Dict[str, Any],
    sink: str,
    source: str,
) -> Dict[str, Any]:
    return info["entry_info"][(sink, source)]


def get_mimo_entry_value(
    info: Dict[str, Any],
    sink: str,
    source: str,
):
    sub_info = get_mimo_entry_info(info, sink=sink, source=source)
    return sub_info["TransferFunction"]