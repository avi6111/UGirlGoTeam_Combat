import * as THREE from 'three';
import { ThreeViewComp } from './ThreeViewComp';

interface BuildingData {
    group: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    baseScale: number;
}

/**
 * 主城场景（three.js 实现）
 * ---------------------------------------------------------------
 * 对标 Cocos 版 oops.gui.open(UIID.Main) 打开的主城界面。
 * 组件只操作自己的 this.node（地面/水晶/主公/建筑都挂它下面）；
 * 背景、雾、太阳/环境光由 ThreeRoot 默认环境提供，这里不再出现 scene.xxx。
 * 支持鼠标/触摸拖拽旋转视角、滚轮缩放、点击建筑选中。
 */
export class ThreeMainViewComp extends ThreeViewComp {
    private crystal!: THREE.Mesh;
    private crystalLight!: THREE.PointLight;
    private hero!: THREE.Group;
    private orbiters: THREE.Mesh[] = [];
    private buildings: BuildingData[] = [];
    private selected: BuildingData | null = null;
    protected elapsed = 0;

    onStart(params: any): void {
        // 全部内容挂到组件自己的节点下；如需改天空/雾才用 this.root.env
        this.buildGround();
        this.buildCenter();
        this.buildBuildings();
        this.buildOrbiters();

        // 点击建筑选中（注册的物体都在本组件节点树内）
        this.root.onPick(
            this.buildings.map(b => b.group),
            obj => this.selectBuilding(obj)
        );

        const playerName = params && params.playerName ? String(params.playerName) : '主公';
        this.root.setHud(
            `【three.js 主城】欢迎回来，${playerName}\n` +
            '拖拽旋转视角 · 滚轮缩放 · 点击建筑选中 · 右上角关闭'
        );
        this.root.setAutoRotate(true);
    }

    onUpdate(dt: number): void {
        this.elapsed += dt;

        // 中央水晶旋转 + 光源呼吸
        this.crystal.rotation.y += dt * 0.9;
        this.crystal.rotation.x += dt * 0.3;
        this.crystalLight.intensity = 1.4 + Math.sin(this.elapsed * 2.2) * 0.5;

        // 主公上下浮动
        this.hero.position.y = 0.9 + Math.sin(this.elapsed * 2) * 0.12;
        this.hero.rotation.y = this.elapsed * 0.6;

        // 环绕光点
        this.orbiters.forEach((m, i) => {
            const a = this.elapsed * 0.7 + (i / this.orbiters.length) * Math.PI * 2;
            m.position.set(Math.cos(a) * 5.2, 2.6 + Math.sin(a * 2) * 0.3, Math.sin(a) * 5.2);
        });

        // 建筑选中动效：放大 + 自发光，未选中平滑回落
        for (const b of this.buildings) {
            const target = b === this.selected ? b.baseScale * 1.18 : b.baseScale;
            const s = THREE.MathUtils.lerp(b.group.scale.x, target, dt * 8);
            b.group.scale.setScalar(s);
            b.bodyMat.emissiveIntensity = THREE.MathUtils.lerp(
                b.bodyMat.emissiveIntensity,
                b === this.selected ? 0.55 : 0,
                dt * 8
            );
        }
    }

    /** 对外方法示例：等价于 Cocos MainViewComp 上的业务方法，可在 onAdded 后调用 */
    playWelcomeHud(msg:string) {
        msg = msg || '【three.js 主城】入场动画播放中…\n（playWelcome() 由 onAdded=>{ 回调触发}）';
        this.root.setHud(msg);
        this.selected = null;
    }

    // ---------------------------------------------------------------
    // 场景搭建：只使用 this.add(...)，不接触 root.scene
    // ---------------------------------------------------------------

    protected buildGround() {
        const ground = new THREE.Mesh(
            new THREE.CircleGeometry(30, 64),
            new THREE.MeshStandardMaterial({ color: 0x6f9a4d, roughness: 1 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.add(ground);

        // 网格辅助线放在地面之上一点，depthWrite 关闭避免共面闪烁
        const grid = new THREE.GridHelper(60, 30, 0x33502a, 0x4a6b3a);
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = 0.35;
        grid.position.y = 0.02;
        this.add(grid);
    }

    private buildCenter() {
        // 石台
        const pedestal = new THREE.Mesh(
            new THREE.CylinderGeometry(1.6, 1.9, 0.6, 24),
            new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.8 })
        );
        pedestal.position.y = 0.3;
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;
        this.add(pedestal);

        // 中央水晶
        this.crystal = new THREE.Mesh(
            new THREE.IcosahedronGeometry(1.1, 0),
            new THREE.MeshStandardMaterial({
                color: 0x57c7ff,
                emissive: 0x1e90ff,
                emissiveIntensity: 1,
                metalness: 0.2,
                roughness: 0.15,
                flatShading: true
            })
        );
        this.crystal.position.y = 2.4;
        this.crystal.castShadow = true;
        this.crystal.name = 'crystal';
        this.add(this.crystal);

        // 水晶点光源（跟随水晶的局部特效光，属于本场景内容）
        this.crystalLight = new THREE.PointLight(0x66ccff, 1.4, 14, 1.6);
        this.crystalLight.position.set(0, 2.6, 0);
        this.add(this.crystalLight);

        // 主公（胶囊身体 + 球头，简化人偶）
        this.hero = new THREE.Group();
        this.hero.name = 'hero';
        const body = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.35, 0.7, 6, 12),
            new THREE.MeshStandardMaterial({ color: 0xd94b3b, roughness: 0.6 })
        );
        body.position.y = 0.85;
        body.castShadow = true;
        const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 16, 16),
            new THREE.MeshStandardMaterial({ color: 0xf2c9a0, roughness: 0.7 })
        );
        head.position.y = 1.6;
        head.castShadow = true;
        this.hero.add(body, head);
        this.hero.position.set(0, 0.9, 2.2);
        this.add(this.hero);
    }

    private buildBuildings() {
        // 围一圈功能建筑（对标主城上的：招募/商店/任务/邮件/爬塔/副本…）
        const names = ['酒馆招募', '黑市商店', '每日任务', '邮件', '试炼塔', '副本入口', '排行榜', '铁匠铺'];
        const colors = [0xe8a13c, 0x8b5cb7, 0x3f9d63, 0xd0678a, 0x4a90d9, 0xc76a4b, 0x5bb5b0, 0x9aa3ad];

        for (let i = 0; i < names.length; i++) {
            const angle = (i / names.length) * Math.PI * 2;
            const h = 2 + (i % 3) * 0.9;
            const radius = 0.75;

            const group = new THREE.Group();
            group.name = names[i];

            const bodyMat = new THREE.MeshStandardMaterial({
                color: colors[i],
                roughness: 0.75,
                emissive: colors[i],
                emissiveIntensity: 0
            });
            const body = new THREE.Mesh(new THREE.BoxGeometry(radius * 2, h, radius * 2), bodyMat);
            body.position.y = h / 2;
            body.castShadow = true;
            body.receiveShadow = true;

            // 屋顶
            const roof = new THREE.Mesh(
                new THREE.ConeGeometry(radius * 1.5, 0.9, 4),
                new THREE.MeshStandardMaterial({ color: 0x7a3b2e, roughness: 0.8 })
            );
            roof.position.y = h + 0.45;
            roof.rotation.y = Math.PI / 4;
            roof.castShadow = true;

            group.add(body, roof);
            group.position.set(Math.cos(angle) * 9, 0, Math.sin(angle) * 9);
            group.lookAt(0, group.position.y, 0);
            this.add(group);

            this.buildings.push({ group, bodyMat, baseScale: 1 });
        }
    }

    private buildOrbiters() {
        const mat = new THREE.MeshStandardMaterial({
            color: 0xffe28a,
            emissive: 0xffb300,
            emissiveIntensity: 0.8
        });
        for (let i = 0; i < 6; i++) {
            const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mat);
            this.add(m);
            this.orbiters.push(m);
        }
    }

    private selectBuilding(obj: THREE.Object3D) {
        const data = this.buildings.find(b => b.group === obj);
        if (!data) return;
        this.selected = data;
        this.root.setHud(`【three.js 主城】选中建筑：${data.group.name}`);
    }
}
