import { computed, ref } from 'vue';
import { TMccscene } from '../assets/script/three/view/TMccscene';
import { UIID } from '../assets/script/three/usePageState';
//import { UIID } from '../assets/script/game/common/config/GameUIConfig';//不能引入。。。。依赖LayerManager, 所以也依赖 cc
//1. `threeOpened` 是模块顶层的 ref，**整个项目导入这个文件，拿到的永远是同一个 ref 对象（单例）**
//2. `launchThree` 内部修改 `threeOpened.value`，所有导入这个变量的 Vue 组件都能响应式自动更新
export const threeOpened = ref(false);
export async function launchThree() {
    const { ThreeGUI } = await import('../assets/script/three/ThreeGUI');
    const { ThreeSceneID } = await import('../assets/script/three/ThreeSceneID');
    const { ThreeMainViewComp } = await import('../assets/script/three/view/ThreeMainViewComp');

    // 已打开则关闭（对标 oops.gui.remove）
    if (ThreeGUI.has(ThreeSceneID.Main)) {
        ThreeGUI.remove(ThreeSceneID.Main);
        threeOpened.value = false;
        return;
    }
    

    // 对标 oops.gui.open(UIID.Main, null, callbacks)
    const root = ThreeGUI.open(
        //ThreeSceneID.Main,
        ThreeSceneID.CCScene,
        { playerName: '执象',prefabId:UIID.Main },
        {
            onAdded: r => {
                // 对标 prefab 挂好后 node.getComponent(MainViewComp)
                // 注意，这里获取错了，，还是Hud 显示正确的
                //r.getComponent(ThreeMainViewComp)?.playWelcomeHud('f_loader.tx->playWelcome() \n由 onAdded=>{ 回调触发}--- 现在是TMccscene.ts');
                r.getComponent(TMccscene)?.playWelcomeHud('f_loader.tx->playWelcome() \n由 onAdded=>{ 回调触发}--- 现在是TMccscene.ts');
            },
            onRemoved: () => {
                threeOpened.value = false;
            }
        }
    );
    threeOpened.value = root !== null;
}