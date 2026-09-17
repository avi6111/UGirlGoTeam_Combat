import * as THREE from 'three';
import type { ThreeRoot } from '../ThreeGUI';

/**
 * Three.js 视图组件基类
 * ---------------------------------------------------------------
 * 对标 oops/Cocos 中挂在节点上的 Component：
 * - Cocos：组件依附 cc.Node，业务只操作 this.node 及其子节点，不直接碰 Scene
 * - Three：每个组件在 addComp 时获得专属节点 this.node（THREE.Group），
 *          所有场景内容挂在 this.node 下；背景/雾/灯光由 ThreeRoot 环境统一提供
 *
 * 生命周期（由 ThreeGUI/ThreeRoot 调用）：
 *   onStart(params)  场景与组件节点就绪，相当于 Cocos 组件的 start()，只执行一次
 *   onUpdate(dt)     每帧回调，dt 单位秒，相当于 Cocos 组件的 update(dt)
 *   onDestroy()      界面关闭时调用（此时节点树尚未释放），用于自定义资源清理
 */
export abstract class ThreeViewComp {
    /** 所属舞台（由 ThreeRoot 注入），仅用于使用舞台能力：setHud/onPick/env 等 */
    root!: ThreeRoot;

    /** 组件自己的根节点（对标 Cocos 的 this.node），所有内容挂它下面 */
    node!: THREE.Group;

    /** 打开界面时透传的参数（oops gui.open 第二参 uiArgs） */
    params: any = null;

    /** @internal 由 ThreeRoot.addComp 调用，完成舞台与节点的双向绑定 */
    _attach(root: ThreeRoot, node: THREE.Group) {
        this.root = root;
        this.node = node;
    }

    /** 初始化：往 this.node 下搭建场景内容、注册事件，只执行一次 */
    abstract onStart(params: any): void;

    /** 每帧更新 */
    onUpdate(_dt: number): void { }

    /** 销毁前回调，可覆盖以释放贴图等自定义资源（几何体/材质框架会自动释放） */
    onDestroy(): void { }

    /** 往自己的节点下挂物体（对标 this.node.addChild） */
    add(...objects: THREE.Object3D[]): this {
        this.node.add(...objects);
        return this;
    }

    /** 在自身节点树内按节点名查找（对标 Cocos 的 this.get("nodeName")） */
    get(name: string): THREE.Object3D | undefined {
        return this.node.getObjectByName(name);
    }
}
