import { _decorator, macro, profiler } from 'cc';
import { oops } from '../../extensions/oops-plugin-framework/assets/core/Oops';
import { Root } from '../../extensions/oops-plugin-framework/assets/core/Root';
import { ecs } from '../../extensions/oops-plugin-framework/assets/libs/ecs/ECS';
import { Account, EcsAccountSystem } from './game/account/Account';
import { EcsBuffSystem } from './game/battle/buff/Buff';
import { EcsSceneSystem, Scene } from './game/battle/scene/Scene';
import { EcsSkillSystem } from './game/battle/skill/Skill';
import { UIConfigData } from './game/common/config/GameUIConfig';
import { smc } from './game/common/ecs/SingletonModuleComp';
import { EcsEquipSystem } from './game/equip/Equip';
import { EcsFubenSystem, Fuben } from './game/fuben/Fuben';
import { EcsInitializeSystem, Initialize } from './game/initialize/Initialize';
import { EcsItemSystem } from './game/item/Item';
import { EcsLeaderSystem } from './game/leader/Leader';
import { EcsPaySystem, Pay } from './game/pay/Pay';
import { EcsRoleSystem } from './game/role/Role';
import { EcsWxSdkSystem, WxSdk } from './game/wx/WxSdk';
import { Book, EcsBookSystem } from './gui/book/Book';
import { BoxBag, EcsBoxBagSystem } from './gui/boxPage/boxBag/BoxBag';
import { Guide } from './gui/guide/Guide';
import { EcsFriendSystem, Friend } from './gui/menu/friend/Friend';
import { EcsMailSystem, Mail } from './gui/menu/mail/Mail';
import { EcsPlayerInfoSystem, PlayerInfo } from './gui/menu/playerInfo/PlayerInfo';
import { EcsPrizeSystem, Prize } from './gui/menu/prize/Prize';
import { EcsRankSystem, Rank } from './gui/menu/rank/Rank';
import { EcsServerSystem, Server } from './gui/menu/set/Server';
import { EcsSetSystem, Set } from './gui/menu/set/Set';
import { EcsShopSystem, Shop } from './gui/menu/shop/Shop';
import { DailyTask, EcsDailyTaskSystem } from './gui/menu/task/DailyTask';
import { EcsXianshiSystem, Xianshi } from './gui/xianshi/Xianshi';
import { EcsLimitTimeSystem, LimitTime } from './gui/xianshiHuodong/LimitTime';
import { EcsZhaomuSystem, Zhaomu } from './gui/zhaomu/Zhaomu';
import { Boss, EcsBossSystem } from './game/battle/boss/Boss';
import { Common, EcsCommonSystem } from './gui/common/Common';
import { DEBUG } from 'cc/env';
import { EcsTowerSystem, Tower } from './game/battle/tower/Tower';
import { EcsLivingroomSystem, Livingroom } from './subpackage/livingroom_page/Livingroom';
import { EcsArtifactSystem } from './subpackage/artifact/Artifact';
import { ArtifactBook, EcsArtifactBookSystem } from './subpackage/artifact_book/ArtifactBook';
import { DuanwuHuodong, EcsDuanwuHuodongSystem } from './subpackage/duanwu_huodong/DuanwuHuodong';

//const { ccclass, property } = _decorator;

/**
 * 1、场景敌我都放两个角色对打
 * 2、定义回合不固定站位
 * 3、角色出招顺序
 * 4、技能释放流程
 */
//@ccclass('Main')//会执行 main.scene......场景内才是启动
export class Main extends Root {
    start() {
        //是否开启多点触摸
        //macro.ENABLE_MULTI_TOUCH = false;

        // if (DEBUG) profiler.showStats();

        // RandomManager.instance.setSeed(123);
        // for (var i = 0; i < 10; i++) {
        //     var a = RandomManager.instance.getRandomInt(1, 100);
        //     console.log(a);
        // }
    }

    protected run() {
        smc.initialize = ecs.getEntity<Initialize>(Initialize);
        smc.account = ecs.getEntity<Account>(Account);
        smc.scene = ecs.getEntity<Scene>(Scene);
        smc.box = ecs.getEntity<BoxBag>(BoxBag);
        smc.book = ecs.getEntity<Book>(Book);
        smc.zhaomu = ecs.getEntity<Zhaomu>(Zhaomu);
        smc.prize = ecs.getEntity<Prize>(Prize);
        smc.dailyTask = ecs.getEntity<DailyTask>(DailyTask);
        smc.rank = ecs.getEntity<Rank>(Rank);
        smc.friend = ecs.getEntity<Friend>(Friend);
        smc.pay = ecs.getEntity<Pay>(Pay);
        smc.limitTime = ecs.getEntity<LimitTime>(LimitTime);
        smc.wxSdk = ecs.getEntity<WxSdk>(WxSdk);
        smc.fuben = ecs.getEntity<Fuben>(Fuben);
        smc.guide = ecs.getEntity<Guide>(Guide);
        smc.shop = ecs.getEntity<Shop>(Shop);
        smc.mail = ecs.getEntity<Mail>(Mail);
        smc.set = ecs.getEntity<Set>(Set);
        smc.server = ecs.getEntity<Server>(Server);
        smc.playerInfo = ecs.getEntity<PlayerInfo>(PlayerInfo);
        smc.xianshi = ecs.getEntity<Xianshi>(Xianshi);
        smc.boss = ecs.getEntity<Boss>(Boss);
        smc.tower = ecs.getEntity<Tower>(Tower);
        smc.common = ecs.getEntity<Common>(Common);
        smc.livingroom = ecs.getEntity<Livingroom>(Livingroom);
        smc.artifactBook = ecs.getEntity<ArtifactBook>(ArtifactBook);
        smc.duanwuHuodong = ecs.getEntity<DuanwuHuodong>(DuanwuHuodong);
    }

    protected initGui() {
        oops.gui.init(UIConfigData);
    }

    protected async initEcsSystem() {
        oops.ecs.add(new EcsInitializeSystem());
        oops.ecs.add(new EcsAccountSystem());
        oops.ecs.add(new EcsPaySystem());
        oops.ecs.add(new EcsRoleSystem());
        oops.ecs.add(new EcsLeaderSystem());
        oops.ecs.add(new EcsEquipSystem());
        oops.ecs.add(new EcsSceneSystem());
        oops.ecs.add(new EcsSkillSystem());
        oops.ecs.add(new EcsBuffSystem());
        oops.ecs.add(new EcsBoxBagSystem());
        oops.ecs.add(new EcsBookSystem());
        oops.ecs.add(new EcsZhaomuSystem());
        oops.ecs.add(new EcsPrizeSystem());
        oops.ecs.add(new EcsDailyTaskSystem());
        oops.ecs.add(new EcsRankSystem());
        oops.ecs.add(new EcsFriendSystem());
        oops.ecs.add(new EcsLimitTimeSystem());
        oops.ecs.add(new EcsWxSdkSystem());
        oops.ecs.add(new EcsFubenSystem());
        oops.ecs.add(new EcsShopSystem());
        oops.ecs.add(new EcsMailSystem());
        oops.ecs.add(new EcsSetSystem());
        oops.ecs.add(new EcsServerSystem());
        oops.ecs.add(new EcsPlayerInfoSystem());
        oops.ecs.add(new EcsXianshiSystem());
        oops.ecs.add(new EcsItemSystem());
        oops.ecs.add(new EcsBossSystem());
        oops.ecs.add(new EcsTowerSystem());
        oops.ecs.add(new EcsCommonSystem());
        oops.ecs.add(new EcsLivingroomSystem());
        oops.ecs.add(new EcsArtifactSystem());
        oops.ecs.add(new EcsArtifactBookSystem());
        oops.ecs.add(new EcsDuanwuHuodongSystem());
    }
}
