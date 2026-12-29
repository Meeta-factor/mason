"""Read a local Mason palette without constructing arbitrary YAML objects."""
import base64
import json
import re

import yaml

FIELDS = {"accent", "background", "forward", "reverse", "highlight"}
HEX = re.compile(r"#[a-fA-F0-9]{6}")


def mapping(node, allowed):
    if not isinstance(node, yaml.MappingNode) or node.tag != "tag:yaml.org,2002:map":
        raise ValueError("请使用 YAML 键值对")
    result = {}
    for key, value in node.value:
        line = key.start_mark.line + 1
        if not isinstance(key, yaml.ScalarNode) or key.value not in allowed:
            raise ValueError(f"第 {line} 行包含未知字段")
        if key.value in result:
            raise ValueError(f"第 {line} 行重复定义了 {key.value}")
        result[key.value] = value
    return result


def import_theme(payload):
    try:
        raw = base64.b64decode(payload, validate=True)
        if not raw or len(raw) > 16 * 1024:
            raise ValueError("样式文件为空或超过 16 KiB")
        doc = yaml.compose(raw.decode("utf-8-sig"), Loader=yaml.SafeLoader)
        root = mapping(doc, {"version", "colors", "node_labels"})
        version = root.get("version")
        if version is not None and (not isinstance(version, yaml.ScalarNode) or version.value != "1"):
            raise ValueError("仅支持 version: 1")
        style = {}
        if "node_labels" in root:
            mode = root["node_labels"]
            if (not isinstance(mode, yaml.ScalarNode) or mode.tag != "tag:yaml.org,2002:str"
                    or mode.value not in ("all", "ports", "none")):
                raise ValueError("node_labels 请填写 all、ports 或 none")
            style["nodeLabels"] = mode.value
            if "colors" not in root:
                return json.dumps(style)
        colors = mapping(root.get("colors"), FIELDS)
        if not colors:
            raise ValueError("colors 下至少需要一种颜色")
        result = {}
        for key, value in colors.items():
            if (not isinstance(value, yaml.ScalarNode) or value.tag != "tag:yaml.org,2002:str"
                    or not HEX.fullmatch(value.value)):
                raise ValueError(f'{key} 请使用带引号的六位颜色值，例如 "#237C93"')
            result["plot" if key == "background" else key] = value.value.lower()
        style["colors"] = result
        return json.dumps(style)
    except UnicodeDecodeError:
        message = "请使用 UTF-8 编码的 YAML 文件"
    except (yaml.YAMLError, RecursionError):
        message = "YAML 格式有误，请检查缩进、引号和字段层级"
    except ValueError as exc:
        message = str(exc)
    return json.dumps({"error": message}, ensure_ascii=False)
