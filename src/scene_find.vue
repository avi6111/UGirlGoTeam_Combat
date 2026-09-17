<script setup lang="ts">
import { computed, ref } from 'vue';
import Scene_preview from './scene_preview.vue';

/** 脚本组件条目（与 分析tools/find-scene-scripts.cjs --json 输出一致） */
interface ScriptItem {
    sceneId: number;
    compressed: string;
    uuid: string | null;
    enabled: boolean | undefined;
    nodeName: string;
    metaPath: string | null;
    sourcePath: string | null;
}

interface ResultGroup {
    file: string;
    depth: number;
    kind: string;
    results: ScriptItem[];
}

interface AnalyzeResponse {
    ok: boolean;
    error?: string;
    target?: string;
    deep?: boolean;
    metaCount?: number;
    groups?: ResultGroup[];
    totalCount?: number;
    missingCount?: number;
}

const dir = ref('assets');
const fileName = ref('main.scene');
const deep = ref(true);
const loading = ref(false);
const errorMsg = ref('');
const result = ref<AnalyzeResponse | null>(null);

const fullPath = computed(() => {
    const d = dir.value.trim().replace(/^[/\\]+|[/\\]+$/g, '');
    const f = fileName.value.trim().replace(/^[/\\]+/, '');
    return d ? `${d}/${f}` : f;
});
function parsePath(pathStr: string) {
  const s = pathStr.replace(/\\/g, '/');
  const lastSlashIndex = s.lastIndexOf('/');

  let _dir: string;
  let _file: string;

  if (lastSlashIndex === -1) {
    _dir = '.';
    _file = s;
  } else {
    _dir = s.substring(0, lastSlashIndex);
    _file = s.substring(lastSlashIndex + 1);
  }

  const dotIndex = _file.lastIndexOf('.');
  let _name = _file;
  let _ext = '';
  if (dotIndex > 0) {
    _name = _file.substring(0, dotIndex);
    _ext = _file.substring(dotIndex);
  }

  return { dir: _dir, file: _file, name: _name, ext: _ext };
}
async function analyzeClild(item: ScriptItem) {
    //测试代码：输入目录 + 文件名字
    //assets/resources/loading/prefab
    //loading.prefab
    //------------------------------------
    if(item.sourcePath==null) return;
    var ret = parsePath(item.sourcePath);
    // 获取文件名（带后缀）
    fileName.value = ret.file; 
    // 获取目录
    dir.value = ret.dir;   
    analyze();
    console.log(item);
}
const threeOpened = ref(false);
//// 一开始的方法；launchThree()，同名了也不会调用，（Threejs 加载Scene 方法）
// /**
//  * 调用 assets/script/three 下的 ThreeGUI（纯 TS + three.js，无 cc 依赖，Vite 可直接编译）
//  * 动态 import 避免页面初次加载就打包 three
//  */
// async function launchThree() {
//     const { ThreeGUI } = await import('../assets/script/three/ThreeGUI');
//     const { ThreeSceneID } = await import('../assets/script/three/ThreeSceneID');
//     const { ThreeMainViewComp } = await import('../assets/script/three/view/ThreeMainViewComp');

//     // 已打开则关闭（对标 oops.gui.remove）
//     if (ThreeGUI.has(ThreeSceneID.Main)) {
//         ThreeGUI.remove(ThreeSceneID.Main);
//         threeOpened.value = false;
//         return;
//     }

//     // 对标 oops.gui.open(UIID.Main, null, callbacks)
//     const root = ThreeGUI.open(
//         ThreeSceneID.Main,
//         { playerName: '执象' },
//         {
//             onAdded: r => {
//                 // 对标 prefab 挂好后 node.getComponent(MainViewComp)
//                 r.getComponent(ThreeMainViewComp)?.playWelcome();
//             },
//             onRemoved: () => {
//                 threeOpened.value = false;
//             }
//         }
//     );
//     threeOpened.value = root !== null;
// }

async function analyze() {
    loading.value = true;
    errorMsg.value = '';
    result.value = null;
    try {
        const resp = await fetch('/api/scene-find', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dir: dir.value, file: fileName.value, deep: deep.value })
        });
        const data: AnalyzeResponse = await resp.json();
        if (!resp.ok || !data.ok) {
            errorMsg.value = data.error || `请求失败（HTTP ${resp.status}）`;
        } else {
            result.value = data;
        }
    } catch (e) {
        errorMsg.value = `网络/服务异常：${String(e)}`;
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <div class="page">
        <header class="header">
            <h1>场景脚本反查工具</h1>
            <p class="sub">解析 .scene / .prefab 中的自定义脚本组件，经压缩 UUID 反查项目 meta 定位源文件</p>
        </header>

        <section class="form-card">
            <div class="form-row">
                <label>
                    <span>目录</span>
                    <input v-model="dir" type="text" placeholder="assets" spellcheck="false" />
                </label>
                <label class="grow">
                    <span>文件名</span>
                    <input
                        v-model="fileName"
                        type="text"
                        placeholder="main.scene"
                        spellcheck="false"
                        @keyup.enter="analyze"
                    />
                </label>
                <label class="check">
                    <input v-model="deep" type="checkbox" />
                    <span>递归预制体 (--deep)</span>
                </label>
                <button :disabled="loading" @click="analyze">
                    {{ loading ? '分析中…' : '开始分析' }}
                </button>
            </div>
            <div class="path-preview">目标路径：<code>{{ fullPath || '（未填写）' }}</code></div>
            <!-- <div class="three-bar">
                <button class="three-btn" @click="launchThree">
                    {{ threeOpened ? '关闭 three.js 主城' : '打开 three.js 主城预览' }}
                </button>
                <span class="three-tip">在全屏 overlay canvas 中运行 ThreeGUI.open(ThreeSceneID.Main)</span>
            </div> -->
            <Scene_preview></Scene_preview>
            <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>
        </section>

        <section v-if="result" class="result">
            <div class="summary">
                <span class="tag">共 {{ result.totalCount }} 个脚本组件</span>
                <span class="tag" :class="{ warn: (result.missingCount ?? 0) > 0 }">
                    {{ result.missingCount ? `${result.missingCount} 个失联` : '全部可定位' }}
                </span>
                <span class="tag muted">索引 meta {{ result.metaCount }} 个</span>
            </div>

            <div v-for="group in result.groups" :key="group.file" class="group">
                <div class="group-title">
                    <span class="badge" :class="group.depth === 0 ? 'main' : 'nested'">{{ group.kind }}</span>
                    <code>{{ group.file }}</code>
                    <span class="count">{{ group.results.length }} 个</span>
                </div>

                <div v-if="group.results.length === 0" class="empty">（无自定义脚本组件）</div>

                <ul v-else class="item-list">
                    <li v-for="item in group.results" :key="`${group.file}-${item.sceneId}`" class="item">
                        <div class="item-head">
                            <span class="node" :title="item.nodeName">● {{ item.nodeName }}</span>
                            <span class="meta">
                                <button @click="analyzeClild(item)">
                                    再分析
                                </button>
                                __id__={{ item.sceneId }}
                                <em :class="item.enabled ? 'on' : 'off'">
                                    {{ item.enabled ? 'enabled' : 'disabled' }}
                                </em>
                            </span>
                        </div>
                        <div class="item-body">
                            <div class="line">
                                <span class="k">压缩类型</span>
                                <code class="mono">{{ item.compressed }}</code>
                            </div>
                            <div class="line">
                                <span class="k">完整UUID</span>
                                <code class="mono">{{ item.uuid || '（无法还原）' }}</code>
                            </div>
                            <div class="line">
                                <span class="k">源文件</span>
                                <code v-if="item.sourcePath" class="src ok">{{ item.sourcePath }}</code>
                                <code v-else class="src miss">未找到（脚本可能已删除/移动）</code>
                            </div>
                        </div>
                    </li>
                </ul>
            </div>
        </section>
    </div>
</template>

<style scoped>
* {
    box-sizing: border-box;
}

.page {
    max-width: 960px;
    margin: 0 auto;
    padding: 32px 20px 60px;
    font-family: -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
    color: #1f2937;
}

.header h1 {
    margin: 0 0 6px;
    font-size: 24px;
}

.sub {
    margin: 0 0 20px;
    color: #6b7280;
    font-size: 13px;
}

.form-card {
    background: #fff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 18px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.form-row {
    display: flex;
    gap: 12px;
    align-items: flex-end;
    flex-wrap: wrap;
}

label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: #6b7280;
}

label.grow {
    flex: 1;
    min-width: 220px;
}

label.check {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    color: #374151;
    font-size: 13px;
    white-space: nowrap;
    padding-bottom: 8px;
}

input[type='text'] {
    height: 36px;
    width: 200px;
    padding: 0 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 13px;
    font-family: Consolas, monospace;
    outline: none;
    transition: border-color 0.15s;
}

input[type='text']:focus {
    border-color: #3b82f6;
}

label.grow input[type='text'] {
    width: 100%;
}

button {
    height: 36px;
    padding: 0 20px;
    border: none;
    border-radius: 6px;
    background: #2563eb;
    color: #fff;
    font-size: 14px;
    cursor: pointer;
    transition: background 0.15s;
}

button:hover:not(:disabled) {
    background: #1d4ed8;
}

button:disabled {
    background: #93c5fd;
    cursor: not-allowed;
}

.path-preview {
    margin-top: 12px;
    font-size: 12px;
    color: #6b7280;
}

.path-preview code {
    background: #f3f4f6;
    padding: 2px 6px;
    border-radius: 4px;
    color: #374151;
}

.error-box {
    margin-top: 12px;
    padding: 10px 12px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 6px;
    color: #dc2626;
    font-size: 13px;
}

.summary {
    display: flex;
    gap: 8px;
    margin: 20px 0 14px;
    flex-wrap: wrap;
}

.tag {
    font-size: 12px;
    padding: 4px 10px;
    border-radius: 999px;
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
}

.tag.warn {
    background: #fff7ed;
    color: #c2410c;
    border-color: #fed7aa;
}

.tag.muted {
    background: #f3f4f6;
    color: #6b7280;
    border-color: #e5e7eb;
}

.group {
    margin-bottom: 22px;
}

.group-title {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 8px 8px 0 0;
    font-size: 13px;
}

.group-title code {
    color: #1d4ed8;
    font-family: Consolas, monospace;
}

.count {
    margin-left: auto;
    color: #9ca3af;
    font-size: 12px;
}

.badge {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 4px;
    color: #fff;
}

.badge.main {
    background: #2563eb;
}

.badge.nested {
    background: #7c3aed;
}

.empty {
    padding: 16px;
    border: 1px solid #e5e7eb;
    border-top: none;
    border-radius: 0 0 8px 8px;
    color: #9ca3af;
    font-size: 13px;
    background: #fff;
}

.item-list {
    list-style: none;
    margin: 0;
    padding: 0;
}

.item {
    border: 1px solid #e5e7eb;
    border-top: none;
    padding: 12px 14px;
    background: #fff;
}

.item:last-child {
    border-radius: 0 0 8px 8px;
}

.item-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
}

.node {
    font-weight: 600;
    font-size: 14px;
    color: #111827;
}

.meta {
    font-size: 12px;
    color: #9ca3af;
}

.meta em {
    font-style: normal;
    margin-left: 8px;
    padding: 1px 6px;
    border-radius: 4px;
}

.meta em.on {
    background: #ecfdf5;
    color: #047857;
}

.meta em.off {
    background: #f3f4f6;
    color: #6b7280;
}

.line {
    display: flex;
    gap: 10px;
    align-items: baseline;
    margin-top: 4px;
    font-size: 12px;
}

.k {
    flex: 0 0 60px;
    color: #9ca3af;
}

.mono {
    font-family: Consolas, "Courier New", monospace;
    font-size: 12px;
    color: #4b5563;
    word-break: break-all;
}

.src.ok {
    color: #047857;
    background: #ecfdf5;
    padding: 1px 6px;
    border-radius: 4px;
}

.src.miss {
    color: #dc2626;
    background: #fef2f2;
    padding: 1px 6px;
    border-radius: 4px;
}

.three-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px dashed #e5e7eb;
}

.three-btn {
    background: #0ea5e9;
}

.three-btn:hover:not(:disabled) {
    background: #0284c7;
}

.three-tip {
    font-size: 12px;
    color: #9ca3af;
}
</style>
