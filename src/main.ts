import { createApp } from 'vue';
import SceneFind from './scene_find.vue';
import { createPinia } from 'pinia'
const pinia = createPinia()
createApp(SceneFind).use(pinia).mount('#app');
