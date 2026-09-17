//import { JsonUtil } from "../../../../extensions/oops-plugin-framework/assets/core/utils/JsonUtil";
//import { TableModuleConf } from "../../game/common/table/TableModuleConf";//也是不能引入
import { ThreeMainViewComp } from "./ThreeMainViewComp";
import { usePageState } from "../usePageState";
//const store = usePageState(); //写在这里会报错，绝对不能写这里，会先import 这个 ts,很高的优先级
export class TMccscene extends ThreeMainViewComp {
    private store = usePageState();
    onStart(params: any): void {
        //super.onStart(params);
        super.buildGround();
        //需要依赖cc, 而且只是 JsonAssets补充获取，不太需要；
        // var tjson = JsonUtil.get(TableModuleConf.TableName)
        // if(tjson[params.prefabId]){
        //     console.log(tjson[params.prefabId].prefabPath)
        //     //this.root.setHud(`【three.js 主城】选中建筑：${params.playerName}`);
        // }
        var config = this.store.uiConfigs[params.prefabId]
        console.log('ffff.prefabId= ',params.prefabId)
        console.log('ffff.isDark= ',this.store.isDark)
        console.log('ffff.config= ',config)
        //var config = this.configs[uiId];
    }

    onUpdate(dt: number): void {
        this.elapsed += dt;
        
    }
}