import * as THREE from 'three';
import { ThreeSceneID } from './ThreeSceneID';
import { ThreeViewComp } from './view/ThreeViewComp';
import { ThreeMainViewComp } from './view/ThreeMainViewComp';
import { TMccscene } from './view/TMccscene';
/**
 * Three.js 界面回调（字段与 oops 框架的 UICallbacks 对齐）
 */
export interface ThreeUICallbacks {
    /** 场景创建、视图组件挂载完成后的回调（对应 oops 的 onAdded(node, params)） */
    onAdded?: (root: ThreeRoot, params: any) => void;
    /** 场景销毁之后的回调（对应 oops 的 onRemoved(node, params)） */
    onRemoved?: (root: ThreeRoot | null, params: any) => void;
    /**
     * 关闭前回调（对应 oops 的 onBeforeRemove(node, next)）
     * 注意：业务侧必须调用 next()，否则场景不会被真正销毁
     */
    onBeforeRemove?: (root: ThreeRoot, next: Function) => void;
}

/** 视图组件构造类型 */
type ViewCompCtor = new () => ThreeViewComp;

/** 已打开场景的运行时记录 */
interface SceneEntry {
    root: ThreeRoot;
    params: any;
    callbacks?: ThreeUICallbacks;
}

/**
 * ThreeRoot 是"舞台"（对标 Cocos 的 Scene + Canvas + Camera 运行环境）：
 * 自带全屏 canvas、renderer/scene/camera、默认环境（背景/雾/灯光）、帧循环。
 * 业务内容不允许直接往 scene 里加，而是挂在各 ViewComp 自己的 node 上。
 */
export class ThreeRoot {
    readonly id: number;

    /** 覆盖在 Cocos 画布之上的全屏容器 */
    readonly container: HTMLDivElement;
    readonly canvas: HTMLCanvasElement;
    readonly renderer: THREE.WebGLRenderer;
    readonly scene: THREE.Scene;
    readonly camera: THREE.PerspectiveCamera;
    readonly clock: THREE.Clock = new THREE.Clock();

    /**
     * 舞台环境门面：背景/雾/灯光等"不属于任何业务组件"的全局设置。
     * 组件有特殊需求（如夜景）时可覆盖，默认无需关心。
     */
    readonly env = {
        setBackground: (color: number) => {
            this.scene.background = new THREE.Color(color);
        },
        setFog: (color: number, near: number, far: number) => {
            this.scene.fog = new THREE.Fog(color, near, far);
        },
        clearFog: () => {
            this.scene.fog = null;
        },
        addLight: (light: THREE.Light) => {
            this.scene.add(light);
            return light;
        }
    };

    /** 挂在该场景上的视图组件（对标 Cocos 节点上的 Component 列表） */
    readonly comps: ThreeViewComp[] = [];

    /** 右上角关闭按钮点击行为，由 ThreeGUI.open 注入 */
    onCloseRequest: (() => void) | null = null;

    /** 相机轨道参数（不引入 OrbitControls，避免 three/addons 路径兼容问题） */
    private orbit = {
        target: new THREE.Vector3(0, 1.5, 0),
        radius: 20,
        theta: 0.7,
        phi: 1.15,
        minRadius: 8,
        maxRadius: 40,
        autoRotate: true,
        rotateSpeed: 0.15
    };

    /** 射线拾取相关 */
    private raycaster = new THREE.Raycaster();
    private pointerNdc = new THREE.Vector2();
    private clickables: THREE.Object3D[] = [];
    private pickCallbacks: ((obj: THREE.Object3D) => void)[] = [];
    private dragging = false;
    private lastPointer = { x: 0, y: 0 };
    private downPointer = { x: 0, y: 0 };

    private rafId = 0;
    private hud!: HTMLDivElement;

    constructor(id: number) {
        this.id = id;

        // ---- DOM：在 Cocos 的 #GameCanvas 之上再盖一层全屏容器 ----
        this.container = document.createElement('div');
        this.container.style.cssText =
            'position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:9999;overflow:hidden;background:#0b0f1a;';
        this.canvas = document.createElement('canvas');
        this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab;';
        this.container.appendChild(this.canvas);
        document.body.appendChild(this.container);

        // ---- 顶部 HUD 文本 ----
        this.hud = document.createElement('div');
        this.hud.style.cssText =
            'position:absolute;top:12px;left:12px;padding:8px 12px;border-radius:8px;' +
            'background:rgba(0,0,0,0.45);color:#fff;font:13px/1.5 sans-serif;' +
            'pointer-events:none;max-width:60vw;white-space:pre-wrap;';
        this.container.appendChild(this.hud);

        // ---- 右上角关闭按钮 ----
        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕ 关闭 three 场景';
        closeBtn.style.cssText =
            'position:absolute;top:12px;right:12px;padding:8px 14px;border:none;border-radius:8px;' +
            'background:#dc2626;color:#fff;font-size:13px;cursor:pointer;';
        closeBtn.addEventListener('click', () => this.onCloseRequest && this.onCloseRequest());
        this.container.appendChild(closeBtn);

        // ---- three 三件套 ----
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(
            50,
            window.innerWidth / window.innerHeight,
            0.1,
            300
        );

        // 默认环境（背景/雾/主光）由舞台统一提供，业务组件不再各自设置
        this.setupDefaultEnv();
        this.bindEvents();
        this.applyCameraPose();
    }

    /** 默认环境：蓝天、距离雾、半球环境光 + 带阴影的太阳平行光 */
    private setupDefaultEnv() {
        this.env.setBackground(0x8fb6d9);
        this.env.setFog(0x8fb6d9, 45, 90);

        const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a6035, 0.85);
        this.scene.add(hemi);

        const sun = new THREE.DirectionalLight(0xffffff, 1.6);
        sun.position.set(14, 22, 10);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.camera.left = -25;
        sun.shadow.camera.right = 25;
        sun.shadow.camera.top = 25;
        sun.shadow.camera.bottom = -25;
        sun.shadow.camera.far = 70;
        this.scene.add(sun);
    }

    // ---------------------------------------------------------------
    // 组件/节点 API（对标 Cocos Component 容器）
    // ---------------------------------------------------------------

    /**
     * 实例化并挂载一个视图组件：
     * 为组件创建专属节点 Group（对标 Cocos 里组件依附的 cc.Node）并挂到 scene，
     * 组件只能操作自己的 node，不直接接触 scene。
     */
    addComp<T extends ThreeViewComp>(cls: new () => T): T {
        const comp = new cls();
        const node = new THREE.Group();
        node.name = cls.name;
        this.scene.add(node);
        comp._attach(this, node);
        this.comps.push(comp);
        return comp;
    }

    /** 按组件类取已挂载组件（对标 node.getComponent(XxxViewComp)） */
    getComponent<T extends ThreeViewComp>(cls: new () => T): T | null {
        const found = this.comps.find(c => c instanceof cls);
        return (found as T) ?? null;
    }

    /** 按 name 在整个场景中查找物体（一般组件内应优先用 this.get 限定自身节点树） */
    get(name: string): THREE.Object3D | undefined {
        return this.scene.getObjectByName(name);
    }

    /** 设置左上角 HUD 文本 */
    setHud(text: string) {
        this.hud.textContent = text;
    }

    // ---------------------------------------------------------------
    // 交互：轨道相机 + 射线拾取
    // ---------------------------------------------------------------

    setAutoRotate(v: boolean) {
        this.orbit.autoRotate = v;
    }

    /** 注册可点击物体与回调（回调参数为被点中的注册物体） */
    onPick(objects: THREE.Object3D[], cb: (obj: THREE.Object3D) => void) {
        objects.forEach(o => this.clickables.push(o));
        this.pickCallbacks.push(cb);
    }

    private onPointerDown = (e: PointerEvent) => {
        this.dragging = true;
        this.lastPointer.x = this.downPointer.x = e.clientX;
        this.lastPointer.y = this.downPointer.y = e.clientY;
        this.canvas.style.cursor = 'grabbing';
        this.canvas.setPointerCapture(e.pointerId);
    };

    private onPointerMove = (e: PointerEvent) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer.x = e.clientX;
        this.lastPointer.y = e.clientY;
        this.orbit.theta -= dx * 0.005;
        this.orbit.phi = THREE.MathUtils.clamp(this.orbit.phi + dy * 0.005, 0.25, Math.PI / 2 - 0.05);
    };

    private onPointerUp = (e: PointerEvent) => {
        if (!this.dragging) return;
        this.dragging = false;
        this.canvas.style.cursor = 'grab';
        // 位移小于 5px 视为点击，做射线拾取
        const moved = Math.hypot(e.clientX - this.downPointer.x, e.clientY - this.downPointer.y);
        if (moved < 5) this.pick(e.clientX, e.clientY);
    };

    private onWheel = (e: WheelEvent) => {
        e.preventDefault();
        this.orbit.radius = THREE.MathUtils.clamp(
            this.orbit.radius + e.deltaY * 0.02,
            this.orbit.minRadius,
            this.orbit.maxRadius
        );
    };

    private pick(clientX: number, clientY: number) {
        if (this.clickables.length === 0) return;
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickables, true);
        if (hits.length === 0) return;

        // 命中点可能是子节点，向上回溯到注册的可点击物体
        let node: THREE.Object3D | null = hits[0].object;
        const registered = new Set(this.clickables);
        while (node && !registered.has(node)) node = node.parent;
        if (node) this.pickCallbacks.forEach(cb => cb(node));
    }

    private applyCameraPose() {
        const { radius, theta, phi, target } = this.orbit;
        this.camera.position.set(
            target.x + radius * Math.sin(phi) * Math.sin(theta),
            target.y + radius * Math.cos(phi),
            target.z + radius * Math.sin(phi) * Math.cos(theta)
        );
        this.camera.lookAt(target);
    }

    // ---------------------------------------------------------------
    // 帧循环与销毁
    // ---------------------------------------------------------------

    start() {
        const loop = () => {
            this.rafId = requestAnimationFrame(loop);
            const dt = Math.min(this.clock.getDelta(), 0.05);
            if (this.orbit.autoRotate && !this.dragging) {
                this.orbit.theta += dt * this.orbit.rotateSpeed;
            }
            this.applyCameraPose();
            for (const comp of this.comps) comp.onUpdate(dt);
            this.renderer.render(this.scene, this.camera);
        };
        this.rafId = requestAnimationFrame(loop);
    }

    private onResize = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    };

    private bindEvents() {
        this.canvas.addEventListener('pointerdown', this.onPointerDown);
        this.canvas.addEventListener('pointermove', this.onPointerMove);
        this.canvas.addEventListener('pointerup', this.onPointerUp);
        this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
        window.addEventListener('resize', this.onResize);
    }

    private unbindEvents() {
        this.canvas.removeEventListener('pointerdown', this.onPointerDown);
        this.canvas.removeEventListener('pointermove', this.onPointerMove);
        this.canvas.removeEventListener('pointerup', this.onPointerUp);
        this.canvas.removeEventListener('wheel', this.onWheel);
        window.removeEventListener('resize', this.onResize);
    }

    dispose() {
        cancelAnimationFrame(this.rafId);
        this.unbindEvents();

        // 按组件节点树分别回收：组件之间互不影响（组件 onDestroy 可先做自定义清理）
        for (const comp of this.comps) {
            comp.onDestroy();
            disposeObjectTree(comp.node);
            this.scene.remove(comp.node);
        }

        this.renderer.dispose();
        this.container.remove();
    }
}

/** 释放一个节点树下所有几何体与材质的 GPU 资源 */
function disposeObjectTree(root: THREE.Object3D) {
    root.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
            mesh.geometry.dispose();
            const mat = mesh.material as THREE.Material | THREE.Material[];
            if (Array.isArray(mat)) mat.forEach(m => m.dispose());
            else if (mat) mat.dispose();
        }
    });
}

/**
 * ThreeGUI —— 对标 oops.gui 的极简 three.js 界面管理器
 *
 * 用法与 oops.gui.open 完全对称：
 * ```ts
 * ThreeGUI.open(ThreeSceneID.Main, { from: "login" }, {
 *     onAdded: (root, params) => {
 *         const view = root.getComponent(ThreeMainViewComp)!;
 *         view.playWelcomeHud();
 *     },
 *     onBeforeRemove: (root, next) => { next(); },
 *     onRemoved: (root, params) => { console.log("three 主城已关闭"); }
 * });
 * ```
 */
export class ThreeGUI {
    private static registry: Map<number, ViewCompCtor> = new Map();
    private static entries: Map<number, SceneEntry> = new Map();

    /** 注册"场景ID -> 视图组件类"，对标 GameUIConfig 中的 prefab 映射 */
    static register(sceneId: number, compCtor: ViewCompCtor) {
        this.registry.set(sceneId, compCtor);
    }

    /** 场景是否已打开（对标 oops.gui.has） */
    static has(sceneId: number): boolean {
        return this.entries.has(sceneId);
    }

    /**
     * 打开一个 three.js 场景（对标 oops.gui.open(uiId, uiArgs, callbacks)）
     * @returns ThreeRoot；非 H5（无 DOM）环境或重复打开时返回 null
     */
    static open(
        sceneId: number,
        uiArgs: any = null,
        callbacks?: ThreeUICallbacks
    ): ThreeRoot | null {
        if (this.entries.has(sceneId)) {
            console.warn(`[ThreeGUI] 场景 ${sceneId} 已处于打开状态`);
            return this.entries.get(sceneId)!.root;
        }

        // three.js 渲染依赖浏览器 DOM/WebGL；微信小游戏环境需改用 wx.createCanvas 适配
        if (typeof document === 'undefined' || typeof window === 'undefined') {
            console.error('[ThreeGUI] 当前平台无 DOM 环境，three.js 场景仅支持 H5');
            return null;
        }

        const ctor = this.registry.get(sceneId);
        if (!ctor) {
            console.error(`[ThreeGUI] 未注册的场景 ID: ${sceneId}`);
            return null;
        }

        const root = new ThreeRoot(sceneId);
        root.onCloseRequest = () => this.remove(sceneId);

        // 挂载视图组件（等价于 prefab 反序列化后挂 ViewComp）
        const comp = root.addComp(ctor);
        comp.params = uiArgs;
        comp.onStart(uiArgs);   // 先把内容搭进组件自己的 node
        root.start();           // 再启动帧循环，避免首帧空场景

        this.entries.set(sceneId, { root, params: uiArgs, callbacks });
        callbacks?.onAdded?.(root, uiArgs);
        return root;
    }

    /**
     * 关闭场景（对标 oops.gui.remove(uiId)）
     * 若指定了 onBeforeRemove，业务侧必须调用 next() 才会真正销毁
     */
    static remove(sceneId: number) {
        const entry = this.entries.get(sceneId);
        if (!entry) return;
        const { root, params, callbacks } = entry;

        const doRemove = () => {
            root.dispose();
            this.entries.delete(sceneId);
            callbacks?.onRemoved?.(null, params);
        };

        if (callbacks?.onBeforeRemove) {
            callbacks.onBeforeRemove(root, doRemove);
        } else {
            doRemove();
        }
    }
}

// 注册内置场景（对标 GameUIConfig 中 UIID.Main -> main.prefab 的配置项）
ThreeGUI.register(ThreeSceneID.Main, ThreeMainViewComp);
ThreeGUI.register(ThreeSceneID.CCScene, TMccscene);
