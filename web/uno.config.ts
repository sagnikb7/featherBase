import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetUno,
} from 'unocss'

export default defineConfig({
  // Icons used via dynamic :class bindings — static scanner can't detect these
  safelist: [
    'i-ph-sun-duotone',
    'i-ph-moon-duotone',
    'i-ph-device-mobile-duotone',
    'i-ph-shooting-star-duotone',
    'i-ph-arrow-right',
    'i-ph-arrow-left',
    'i-ph-arrow-up-right',
    'i-ph-info',
    'i-ph-list-numbers',
    // Diet food group icons (src/utils/dietIcons.ts)
    'i-ph-egg',
    'i-ph-hexagon',
    'i-ph-trash',
    'i-ph-bone',
    'i-ph-acorn',
    'i-ph-cherries',
    'i-ph-butterfly',
    'i-ph-bug',
    'i-ph-waves',
    'i-ph-fish',
    'i-ph-shrimp',
    'i-ph-spiral',
    'i-ph-drop',
    'i-ph-footprints',
    'i-ph-bird',
    'i-ph-paw-print',
    'i-ph-grains',
    'i-ph-carrot',
    'i-ph-flower-lotus',
    'i-ph-leaf',
    'i-ph-fork-knife',
  ],
  shortcuts: [
    [
      'btn',
      'px-5 py-2 rounded-full inline-block text-white cursor-pointer disabled:cursor-default disabled:opacity-50',
    ],
    [
      'icon-btn',
      'text-[0.9em] inline-block cursor-pointer select-none opacity-75 transition duration-200 ease-in-out hover:opacity-100 !outline-none',
    ],
  ],
  presets: [
    presetUno(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      warn: true,
    }),
  ],
})
