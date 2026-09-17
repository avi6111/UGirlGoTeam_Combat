/// <reference types="vite/client" />

// 让 TypeScript 认识 .vue 单文件组件
declare module '*.vue' {
    import type { DefineComponent } from 'vue';
    const component: DefineComponent<{}, {}, any>;
    export default component;
}

// 注意：这里【故意不声明】'cc' / 'cc/env' 模块，
// 以便保留 Cocos Main.ts 在 Vite 环境下的真实解析报错，方便排查。
