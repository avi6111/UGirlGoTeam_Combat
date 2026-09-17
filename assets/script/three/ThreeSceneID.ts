/**
 * Three.js 场景界面唯一标识
 * ---------------------------------------------------------------
 * 对应 Cocos/oops 体系中的 UIID（GameUIConfig），
 * 但这里注册的不是 prefab 路径，而是 ThreeViewComp 视图组件类。
 */
export enum ThreeSceneID {
    /** 主城场景（three.js 实现，对应 oops 的 UIID.Main） */
    Main = 5001,
    CCScene,
}
