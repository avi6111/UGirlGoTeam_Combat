/**
 * Cocos Creator 场景/预制体自定义脚本反查工具
 * ---------------------------------------------------------------
 * 作用：
 *   解析 .scene / .prefab 中所有非 cc. 开头的自定义脚本类型（23位压缩UUID），
 *   还原成完整 UUID，并遍历项目 .meta 文件反查对应的脚本源文件。
 *
 * 用法（在项目根目录执行）：
 *   node 分析tools/find-scene-scripts.cjs                              # 默认分析 assets/main.scene
 *   node 分析tools/find-scene-scripts.cjs <文件相对路径> [--deep] [--json]
 *
 * 环境：Node.js 14+，无需安装任何依赖
 */

const fs = require("fs");
const path = require("path");

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// 扫描这些目录之外的全部 .meta（排除生成/缓存目录）
const EXCLUDE_DIRS = new Set([
    "node_modules", "temp", "library", "build", "local",
    "profiles", "settings", ".creator", ".git"
]);

/**
 * 压缩UUID(23位) -> 完整UUID(36位)
 * 规则：前5位hex原样；之后每2个Base64字符还原3个hex
 */
function decompressUuid(str) {
    if (!str || str.length !== 23) return null;
    let hex = str.slice(0, 5);
    for (let i = 5; i < 23; i += 2) {
        const l = B64.indexOf(str[i]);
        const r = B64.indexOf(str[i + 1]);
        if (l < 0 || r < 0) return null;
        hex += (l >> 2).toString(16);
        hex += (((l & 3) << 2) | (r >> 4)).toString(16);
        hex += (r & 0xf).toString(16);
    }
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** 判断 __type__ 是否为“自定义脚本压缩类型”（23位Base64；引擎辅助类如 CCPropertyOverrideInfo 长度不符会被排除） */
function isCustomScriptType(type) {
    return typeof type === "string"
        && !type.startsWith("cc.")
        && type.length === 23
        && [...type].every(ch => B64.includes(ch) || ch === "+" || ch === "/");
}

/** 递归收集项目内所有 meta：uuid -> meta相对路径 */
function buildUuidMap(rootDir) {
    const map = new Map();
    (function walk(dir) {
        let entries = [];
        try { entries = fs.readdirSync(dir); } catch { return; }
        for (const name of entries) {
            if (EXCLUDE_DIRS.has(name)) continue;
            const p = path.join(dir, name);
            let st;
            try { st = fs.statSync(p); } catch { continue; }
            if (st.isDirectory()) {
                walk(p);
            } else if (name.endsWith(".meta")) {
                try {
                    const json = JSON.parse(fs.readFileSync(p, "utf8"));
                    if (json.uuid) map.set(json.uuid, path.relative(rootDir, p).replace(/\\/g, "/"));
                } catch { /* 忽略无法解析的 meta */ }
            }
        }
    })(rootDir);
    return map;
}

/** 解析单个场景/预制体文件，返回自定义脚本组件信息 */
function analyzeFile(filePath, uuidMap) {
    const arr = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const results = [];
    const prefabAssets = new Set();

    arr.forEach((obj, sceneId) => {
        if (!obj || typeof obj !== "object") return;

        // 收集文件引用的预制体资源（用于 --deep）
        if (obj.asset && obj.asset.__uuid__) prefabAssets.add(obj.asset.__uuid__);

        if (!isCustomScriptType(obj.__type__)) return;

        let nodeName = "(无node引用)";
        if (obj.node && typeof obj.node.__id__ === "number") {
            const node = arr[obj.node.__id__];
            nodeName = node && node._name ? node._name : `(未命名节点 __id__=${obj.node.__id__})`;
        }

        const fullUuid = decompressUuid(obj.__type__);
        const metaPath = fullUuid ? uuidMap.get(fullUuid) : null;

        results.push({
            sceneId,
            compressed: obj.__type__,
            uuid: fullUuid,
            enabled: obj._enabled,
            nodeName,
            metaPath: metaPath || null,
            sourcePath: metaPath ? metaPath.replace(/\.meta$/, "") : null
        });
    });

    return { results, prefabAssets: [...prefabAssets] };
}

function printHeader(title) {
    console.log("\n" + "=".repeat(78));
    console.log(title);
    console.log("=".repeat(78));
}

function main() {
    const args = process.argv.slice(2);
    const deep = args.includes("--deep");
    const json = args.includes("--json");
    const targetArg = args.find(a => !a.startsWith("--")) || "assets/main.scene";
    const rootDir = process.cwd();
    const targetFile = path.resolve(rootDir, targetArg);

    if (!fs.existsSync(targetFile)) {
        if (json) {
            console.log(JSON.stringify({ ok: false, error: `文件不存在: ${targetArg}` }));
        } else {
            console.error(`[错误] 文件不存在: ${targetArg}`);
        }
        process.exit(1);
    }

    if (!json) console.log("正在扫描项目 .meta 文件 ...");
    const uuidMap = buildUuidMap(rootDir);
    if (!json) console.log(`共索引 ${uuidMap.size} 个资源 UUID`);

    const visited = new Set();
    const queue = [{ file: targetArg, depth: 0 }];
    const groups = [];
    let totalCount = 0;
    let missingCount = 0;

    while (queue.length) {
        const { file, depth } = queue.shift();
        const abs = path.resolve(rootDir, file);
        if (visited.has(abs)) continue;
        visited.add(abs);

        let info;
        try {
            info = analyzeFile(abs, uuidMap);
        } catch (e) {
            if (json) {
                console.log(JSON.stringify({ ok: false, error: `解析失败 ${file}: ${e.message}` }));
                process.exit(1);
            }
            console.error(`\n[警告] 解析失败 ${file}: ${e.message}`);
            continue;
        }

        groups.push({ file, depth, kind: depth === 0 ? "主文件" : "嵌套预制体", results: info.results });
        info.results.forEach(r => {
            totalCount++;
            if (!r.sourcePath) missingCount++;
        });

        if (!json) {
            printHeader(`${depth === 0 ? "主文件" : "嵌套预制体"}: ${file}`);
            if (info.results.length === 0) {
                console.log("（无自定义脚本组件）");
            }

            const printedTypes = new Set();
            info.results.forEach(r => {
                const dup = printedTypes.has(r.compressed);
                printedTypes.add(r.compressed);

                console.log(`\n● 节点: ${r.nodeName}    [对象 __id__=${r.sceneId}, enabled=${r.enabled}]`);
                console.log(`  压缩类型 : ${r.compressed}`);
                console.log(`  完整UUID : ${r.uuid || "(无法还原)"}`);
                if (r.sourcePath) {
                    console.log(`  源文件   : ${r.sourcePath}`);
                } else {
                    console.log("  源文件   : !! 未在项目 meta 中找到（脚本可能已删除/移动，或位于未扫描目录）");
                }
                if (dup) console.log("  （该类型在本文件中出现多次）");
            });
        }

        if (deep) {
            for (const assetUuid of info.prefabAssets) {
                const full = assetUuid.length === 36 ? assetUuid : decompressUuid(assetUuid);
                const meta = full && uuidMap.get(full);
                if (meta && meta.endsWith(".prefab.meta")) {
                    queue.push({ file: meta.replace(/\.meta$/, ""), depth: depth + 1 });
                }
            }
        }
    }

    if (json) {
        // 结构化输出（供 Web 接口调用）
        console.log(JSON.stringify({
            ok: true,
            target: targetArg,
            deep,
            metaCount: uuidMap.size,
            groups,
            totalCount,
            missingCount
        }));
    } else {
        console.log("\n" + "-".repeat(78));
        console.log(`统计：自定义脚本组件 ${totalCount} 个${missingCount ? `，其中 ${missingCount} 个找不到源文件` : "，全部可定位"}`);
        if (!deep) console.log("提示：加 --deep 参数可递归分析文件中引用的预制体");
    }
}

main();
