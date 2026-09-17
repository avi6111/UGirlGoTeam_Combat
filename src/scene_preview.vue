<template>
  <div class="three-bar">
    <button class="three-btn" @click="launchThree">
      {{ threeOpened ? '关闭 three.js 主城' : '打开 three.js 主城预览' }}
    </button>
    <span class="three-tip">在全屏 overlay canvas 中运行 ThreeGUI.open(ThreeSceneID.Main)</span>
  </div>
</template>

<script setup lang="ts">
// 引入你已有的scene_f_loader模块，根据你的实际路径修改
import { launchThree,threeOpened } from './scene_f_loader'

// 控制开关状态变量


</script>

<style scoped>
.three-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
}
.three-btn {
  padding: 6px 12px;
  cursor: pointer;
}
.three-tip {
  font-size: 12px;
  color: #666;
}
</style>
