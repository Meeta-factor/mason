import ast
import csv
import io
from typing import Any, Dict, cast

import streamlit as st
import sympy as sp

from mason.solver import MasonSolver, MIMOSFGSolver, ShannonHappSolver
from mason.web_render import (
    render_mason_blocks,
    render_shannon_blocks,
    latex_node,
)


# =========================
# Page Config
# =========================

st.set_page_config(
    page_title="Mason Solver Web",
    page_icon="🧮",
    layout="wide",
)


# =========================
# Default Examples
# =========================

DEFAULT_SISO = """{
    "edges": [
        ["R", "x1", "G1"],
        ["x1", "x2", "G2"],
        ["x2", "C", "G3"],
        ["x2", "x1", "-H1"],
        ["C", "x2", "-H2"]
    ],
    "source": "R",
    "sink": "C"
}"""


DEFAULT_MIMO = """{
    "edges": [
        ["R1", "C1", "G11"],
        ["R1", "C2", "G12"],
        ["R2", "C1", "G21"],
        ["R2", "C2", "G22"]
    ],
    "sources": ["R1", "R2"],
    "sinks": ["C1", "C2"]
}"""


# =========================
# Utility Functions
# =========================

def parse_csv_edges(uploaded_file) -> list[tuple[str, str, str]]:
    """
    Parse CSV edge table.

    Supported headers:
        start,end,gain

    Also supports:
        from,to,gain
        u,v,gain
    """
    if uploaded_file is None:
        raise ValueError("Upload a CSV file before clicking Solve.")

    content = uploaded_file.getvalue().decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(content))

    if reader.fieldnames is None:
        raise ValueError("The CSV file is missing its header row. Use 'start,end,gain' as the first row.")

    original_fieldnames = reader.fieldnames
    stripped_to_original = {
        name.strip(): name
        for name in original_fieldnames
    }

    def pick_column(candidates: list[str]) -> str:
        for name in candidates:
            if name in stripped_to_original:
                return stripped_to_original[name]

        raise ValueError(f"Missing a required CSV column. Expected one of {candidates}.")

    start_col = pick_column(["start", "from", "u"])
    end_col = pick_column(["end", "to", "v"])
    gain_col = pick_column(["gain", "G", "weight"])

    edges: list[tuple[str, str, str]] = []

    for row in reader:
        start = str(row.get(start_col, "")).strip()
        end = str(row.get(end_col, "")).strip()
        gain = str(row.get(gain_col, "")).strip()

        if not start or not end or not gain:
            continue

        edges.append((start, end, gain))

    if not edges:
        raise ValueError("No valid edges found. Provide a start node, an end node and a gain for each edge.")

    return edges


def parse_data(text: str) -> Dict[str, Any]:
    """
    Parse graph data from the text area.

    ast.literal_eval can parse Python-style dicts and JSON-like dicts
    with double quotes.
    """
    try:
        data = ast.literal_eval(text)
    except Exception as exc:
        raise ValueError(f"Could not parse the graph data. {exc}") from exc

    if not isinstance(data, dict):
        raise ValueError("Enter the graph data as a Python dictionary.")

    if "edges" not in data:
        raise ValueError("The graph data must include an 'edges' key.")

    return data


def init_session_state() -> None:
    defaults = {
        "solved": False,
        "result_mode": None,
        "result_data": None,
        "result_T": None,
        "result_G": None,
        "result_info": None,
        "last_error": None,
    }

    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value


def clear_result() -> None:
    st.session_state.solved = False
    st.session_state.result_mode = None
    st.session_state.result_data = None
    st.session_state.result_T = None
    st.session_state.result_G = None
    st.session_state.result_info = None
    st.session_state.last_error = None


def display_math_line(latex: str) -> None:
    """
    Left-aligned single-line math display.
    """
    st.markdown(rf"$\displaystyle {latex}$")


def display_latex_blocks(blocks) -> None:
    """
    Display LaTeX blocks grouped by section.

    Each LaTeX block is rendered as a left-aligned single line.
    """
    current_section = None

    for block in blocks:
        section = block.get("section", "Derivation")
        latex = block.get("latex", "")

        if section != current_section:
            current_section = section
            st.markdown(f"### {current_section}")

        display_math_line(latex)


# =========================
# Main App
# =========================

init_session_state()

st.title("Mason Solver Web")
st.caption("Symbolic Mason Gain Formula Solver for Signal Flow Graphs")

mode = st.sidebar.selectbox(
    "System Type",
    ["SISO Mason", "SISO Shannon-Happ", "MIMO Mason"],
    key="mode",
)

expand_result = st.sidebar.checkbox(
    "Expand result",
    value=False,
    key="expand_result",
)

if st.sidebar.button("Clear Result"):
    clear_result()

if mode == "MIMO Mason":
    default_text = DEFAULT_MIMO
else:
    default_text = DEFAULT_SISO


# =========================
# Input Method
# =========================

st.markdown("### Input Method")

input_method = st.radio(
    "Choose input method",
    ["Manual Dict", "CSV Upload"],
    horizontal=True,
    key=f"input_method_{mode}",
)

uploaded_csv = None
raw_data = ""
csv_source = ""
csv_sink = ""
csv_sources_text = ""
csv_sinks_text = ""

if input_method == "CSV Upload":
    uploaded_csv = st.file_uploader(
        "Upload edge CSV",
        type=["csv"],
        key=f"csv_upload_{mode}",
    )

    st.caption("CSV columns: start,end,gain")

    if mode in ["SISO Mason", "SISO Shannon-Happ"]:
        col1, col2 = st.columns(2)

        with col1:
            csv_source = st.text_input(
                "Source node",
                value="R",
                key=f"csv_source_{mode}",
            )

        with col2:
            csv_sink = st.text_input(
                "Sink node",
                value="C",
                key=f"csv_sink_{mode}",
            )

    elif mode == "MIMO Mason":
        col1, col2 = st.columns(2)

        with col1:
            csv_sources_text = st.text_input(
                "Sources, separated by comma",
                value="R1,R2",
                key=f"csv_sources_{mode}",
            )

        with col2:
            csv_sinks_text = st.text_input(
                "Sinks, separated by comma",
                value="C1,C2",
                key=f"csv_sinks_{mode}",
            )

else:
    raw_data = st.text_area(
        "Input graph data",
        value=default_text,
        height=300,
        key=f"raw_data_{mode}",
    )


solve_clicked = st.button("Solve", type="primary")


# =========================
# Solve Logic
# =========================

if solve_clicked:
    try:
        if input_method == "CSV Upload":
            edges = parse_csv_edges(uploaded_csv)

            if mode in ["SISO Mason", "SISO Shannon-Happ"]:
                source = csv_source.strip()
                sink = csv_sink.strip()

                if not source or not sink:
                    raise ValueError("Enter both a source node and a sink node for the uploaded CSV file.")

                data: Dict[str, Any] = {
                    "edges": edges,
                    "source": source,
                    "sink": sink,
                }

            elif mode == "MIMO Mason":
                sources = [
                    item.strip()
                    for item in csv_sources_text.split(",")
                    if item.strip()
                ]

                sinks = [
                    item.strip()
                    for item in csv_sinks_text.split(",")
                    if item.strip()
                ]

                if not sources or not sinks:
                    raise ValueError("Enter at least one source and one sink for the uploaded CSV file.")

                data = {
                    "edges": edges,
                    "sources": sources,
                    "sinks": sinks,
                }

            else:
                raise ValueError(f"Unknown system type '{mode}'.")

        else:
            data = parse_data(raw_data)

        if mode == "SISO Mason":
            if "source" not in data or "sink" not in data:
                raise ValueError("SISO Mason requires both 'source' and 'sink'.")

            solver = MasonSolver()
            solver.load_from_dict(data)

            T, info = solver.solve(expand_result=expand_result)

            st.session_state.solved = True
            st.session_state.result_mode = mode
            st.session_state.result_data = data
            st.session_state.result_T = T
            st.session_state.result_G = None
            st.session_state.result_info = info
            st.session_state.last_error = None

        elif mode == "SISO Shannon-Happ":
            if "source" not in data or "sink" not in data:
                raise ValueError("SISO Shannon-Happ requires both 'source' and 'sink'.")

            solver = ShannonHappSolver()
            solver.load_from_dict(data)

            T, info = solver.solve(expand_result=expand_result)

            st.session_state.solved = True
            st.session_state.result_mode = mode
            st.session_state.result_data = data
            st.session_state.result_T = T
            st.session_state.result_G = None
            st.session_state.result_info = info
            st.session_state.last_error = None

        elif mode == "MIMO Mason":
            if "sources" not in data or "sinks" not in data:
                raise ValueError("MIMO Mason requires both 'sources' and 'sinks'.")

            solver = MIMOSFGSolver(MasonSolver)
            solver.load_from_dict(data)

            G, info = solver.transfer_matrix(
                sources=data["sources"],
                sinks=data["sinks"],
                expand_result=expand_result,
            )

            st.session_state.solved = True
            st.session_state.result_mode = mode
            st.session_state.result_data = data
            st.session_state.result_T = None
            st.session_state.result_G = G
            st.session_state.result_info = info
            st.session_state.last_error = None

        else:
            raise ValueError(f"Unknown system type '{mode}'.")

    except Exception as exc:
        st.session_state.solved = False
        st.session_state.result_mode = None
        st.session_state.result_data = None
        st.session_state.result_T = None
        st.session_state.result_G = None
        st.session_state.result_info = None
        st.session_state.last_error = str(exc)


# =========================
# Error Display
# =========================

if st.session_state.last_error:
    st.error(st.session_state.last_error)


# =========================
# Result Display
# =========================

if st.session_state.solved and st.session_state.result_mode == mode:
    data = cast(Dict[str, Any], st.session_state.result_data)
    info = cast(Dict[str, Any], st.session_state.result_info)

    st.divider()

    if mode == "SISO Mason":
        T = st.session_state.result_T
        assert T is not None

        st.subheader("Transfer Function")
        display_math_line(rf"T(s) = {sp.latex(T)}")

        st.subheader("Derivation")
        blocks = render_mason_blocks(info)
        display_latex_blocks(blocks)

    elif mode == "SISO Shannon-Happ":
        T = st.session_state.result_T
        assert T is not None

        st.subheader("Transfer Function")
        display_math_line(rf"T(s) = {sp.latex(T)}")

        st.subheader("Derivation")
        blocks = render_shannon_blocks(info)
        display_latex_blocks(blocks)

    elif mode == "MIMO Mason":
        G = st.session_state.result_G
        assert G is not None

        st.subheader("Transfer Matrix")
        display_math_line(rf"G(s) = {sp.latex(G)}")

        st.subheader("Select Matrix Entry")

        col1, col2 = st.columns(2)

        with col1:
            sink = st.selectbox(
                "Select output / sink",
                data["sinks"],
                key="selected_sink",
            )

        with col2:
            source = st.selectbox(
                "Select input / source",
                data["sources"],
                key="selected_source",
            )

        sub_info = info["entry_info"][(sink, source)]
        transfer_function = sub_info["TransferFunction"]

        st.subheader(f"Derivation for {sink} / {source}")

        display_math_line(
            rf"G_{{{latex_node(sink)},{latex_node(source)}}}(s)"
            rf" = {sp.latex(transfer_function)}"
        )

        blocks = render_mason_blocks(sub_info)
        display_latex_blocks(blocks)

elif st.session_state.solved and st.session_state.result_mode != mode:
    st.info("The system type has changed since the last calculation. Click Solve to update the results.")