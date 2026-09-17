import { ref, watchEffect } from 'vue';
import { defineStore } from 'pinia';
/** 界面层类型 */
export enum LayerType {
    /** 游戏层 */
    Game = "LayerGame",
    /** 主界面层 */
    UI = "LayerUI",
    /** 主界面菜单层 */
    Menu = "Menu",
    /** 弹窗层 */
    PopUp = "LayerPopUp",
    /** 模式窗口层 */
    Dialog = "LayerDialog",
    /** 系统触发模式窗口层 */
    System = "LayerSystem",
    /** 滚动消息提示层 */
    Notify = "LayerNotify",
    /** 新手引导层 */
    Guide = "LayerGuide"
}
export interface UIConfig {
    /** 远程包名 */
    bundle?: string;
    /** 窗口层级 */
    layer: LayerType;
    /** 预制资源相对路径 */
    prefab: string;
}
export const usePageState = defineStore('pageState', () => {
  const pageTitle = ref('视频编辑（CcClip）');
  // 暗色模式
  const isDark = ref(localStorage.theme !== 'light');
  // const isLoading = ref(localStorage.loadingPage === '1');
  // const hideSubMenu = ref(localStorage.showSubmenu === '0');
  // watchEffect(() => {
  //   console.log(`switch to ${isDark.value ? 'dark' : 'light'}`);
  //   localStorage.theme = isDark.value ? 'dark' : 'light';
  //   localStorage.loadingPage = isLoading.value ? '1' : '0';
  //   localStorage.hideSubMenu = hideSubMenu.value ? '1' : '0';
  //   document.documentElement.classList[isDark.value ? 'add' : 'remove']('dark');
  // });
  const uiConfigs : { [key: number]: UIConfig } = {
    [UIID.Loading]: { layer: LayerType.UI, prefab: "loading/prefab/loading" },
    [UIID.Netinstable]: { layer: LayerType.PopUp, prefab: "common/prefab/netinstable" },
    [UIID.Netloading]: { layer: LayerType.PopUp, prefab: "common/prefab/netloading" },
    [UIID.Window]: { layer: LayerType.Dialog, prefab: "common/prefab/window" },
    [UIID.Main]: { layer: LayerType.Menu, prefab: "gui/main/main" },
    [UIID.RolePage]: { layer: LayerType.UI, prefab: "gui/role_page/role_page" },
    //[UIID.EquipPage]: { layer: LayerType.UI, prefab: "gui/equip_page/equip_page" },
    //[UIID.BoxPage]: { layer: LayerType.UI, prefab: "gui/box_page/box_page" },
  }
  // // 属性宽度
  // const attrWidth = ref(parseInt(localStorage.attrW || '320'));
  // // 轨道高度
  // const trackHeight = ref(parseInt(localStorage.trackH || '380'));
  // watchEffect(() => {
  //   localStorage.attrW = attrWidth.value;
  //   localStorage.trackH = trackHeight.value;
  // });

  return {
    pageTitle,
    isDark,
    uiConfigs,
  };
});

/** 界面唯一标识（方便服务器通过编号数据触发界面打开） */
export enum UIID {
    /** 资源加载界面 */
    Loading = 999991,
    /** 弹窗界面 */
    Window = 999992,
    /** 加载与延时提示界面 */
    Netinstable = 999993,
    /** 加载与延时提示界面 */
    Netloading = 99999311,
    /** 游戏主界面 */
    Main = 1006,
    /** 武将分页 */
    RolePage = 1001,
    /** 武将详情 */
    RolePageDetails = 999996,
}
