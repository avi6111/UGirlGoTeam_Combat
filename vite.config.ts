import { defineConfig, type Plugin, type Connect } from 'vite';
import vue from '@vitejs/plugin-vue';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = process.cwd();
const ANALYZE_SCRIPT = path.resolve(ROOT, '分析tools/find-scene-scripts.cjs');
const ALLOWED_EXT = new Set(['.scene', '.prefab']);

function sendJson(res: Connect.ServerResponse, status: number, data: unknown) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
}

/**
 * 本地分析接口：POST /api/scene-find
 * body: { dir?: string; file?: string; deep?: boolean }
 *   dir  相对项目根的目录，默认 assets
 *   file 场景/预制体文件名，默认 main.scene
 * 仅 dev server 可用，用于页面调用 Node 分析脚本
 */
function sceneFindPlugin(): Plugin {
    return {
        name: 'scene-find-api',
        configureServer(server) {
            server.middlewares.use('/api/scene-find', (req, res) => {
                if (req.method !== 'POST') {
                    sendJson(res, 405, { ok: false, error: '仅支持 POST' });
                    return;
                }

                let raw = '';
                req.on('data', chunk => { raw += chunk; });
                req.on('end', () => {
                    let body: { dir?: string; file?: string; deep?: boolean } = {};
                    try {
                        body = raw ? JSON.parse(raw) : {};
                    } catch {
                        sendJson(res, 400, { ok: false, error: '请求体不是合法 JSON' });
                        return;
                    }

                    const dir = (body.dir || 'assets').trim().replace(/^[/\\]+|[/\\]+$/g, '');
                    const file = (body.file || 'main.scene').trim().replace(/^[/\\]+/, '');
                    const relPath = path.posix.join(...dir.split(/[\\/]/), ...file.split(/[\\/]/));
                    const absPath = path.resolve(ROOT, relPath);

                    // 安全：禁止目录穿越、限制后缀、必须位于项目根内
                    if (!absPath.startsWith(path.resolve(ROOT) + path.sep) && absPath !== path.resolve(ROOT)) {
                        sendJson(res, 403, { ok: false, error: '路径超出项目根目录，已拒绝' });
                        return;
                    }
                    if (!ALLOWED_EXT.has(path.extname(absPath).toLowerCase())) {
                        sendJson(res, 400, { ok: false, error: '仅支持 .scene / .prefab 文件' });
                        return;
                    }
                    if (!fs.existsSync(absPath)) {
                        sendJson(res, 404, { ok: false, error: `文件不存在: ${relPath}` });
                        return;
                    }
                    if (!fs.existsSync(ANALYZE_SCRIPT)) {
                        sendJson(res, 500, { ok: false, error: '分析脚本不存在: 分析tools/find-scene-scripts.cjs' });
                        return;
                    }

                    // 参数以数组传递，不走 shell，避免命令注入
                    const args = [ANALYZE_SCRIPT, relPath];
                    if (body.deep) args.push('--deep');
                    args.push('--json');

                    const child = spawn(process.execPath, args, { cwd: ROOT });
                    let stdout = '';
                    let stderr = '';
                    child.stdout.on('data', d => { stdout += d; });
                    child.stderr.on('data', d => { stderr += d; });
                    child.on('error', err => sendJson(res, 500, { ok: false, error: err.message }));
                    child.on('close', code => {
                        if (code !== 0 || !stdout.trim()) {
                            sendJson(res, 500, { ok: false, error: stderr || `分析脚本退出码 ${code}` });
                            return;
                        }
                        try {
                            const parsed = JSON.parse(stdout.trim().split(/\r?\n/).pop()!);
                            sendJson(res, 200, parsed);
                        } catch (e) {
                            sendJson(res, 500, { ok: false, error: '解析脚本输出失败', raw: stdout, detail: String(e) });
                        }
                    });
                });
            });
        }
    };
}

// Vite + Vue3 环境（与 Cocos Creator 工程共存于根目录）
export default defineConfig({
    plugins: [vue(), sceneFindPlugin()],
    server: {
        port: 5173,
        open: true,
        // Cocos 工程目录较大，忽略与 Web 调试无关的目录（extensions 不能忽略，Main.ts 会引用）
        watch: {
            ignored: [
                '**/build/**',
                '**/temp/**',
                '**/library/**',
                '**/local/**',
                '**/profiles/**',
                '**/settings/**',
                '**/excel/**',
                '**/node_modules/**'
            ]
        }
    }
});
