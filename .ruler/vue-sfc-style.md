# Vue SFC style pattern

Team style for every `.vue` file in this repository, so code written by different people and agents looks identical. Apply it when writing, editing or reviewing SFCs. Bookstore-specific decisions in `.ruler/bookstore.md` take precedence if they ever conflict. Items marked *(by hand)* are not enforced by ESLint; check them yourself. Attribute order and attributes-per-line are enforced by `vue/attributes-order` and `vue/max-attributes-per-line` in `eslint.config.js` (`npm run lint -- --fix`).

## File structure

- Block order: `<template>` → `<script lang="ts" setup>` (`lang` before `setup`) → `<style lang="scss" scoped>`. The style block is always present, even if empty.
- Indent the contents of `<script>` by one level (2 spaces). `<style>` content is **not** indented relative to its tag *(by hand)*.

## `<script setup>` order

Groups, top to bottom: type-only imports → value imports → `Prop`/`Emit` interfaces → `defineProps`/`defineEmits` → composables (`useI18n`, stores, ...) → refs/computed → functions → watchers → lifecycle hooks.

- One blank line between groups, **none** between members of the same group (two `computed`s or two `function`s back to back have no blank line between them) *(by hand)*.
- Event handlers start with `on` (`onLogout`, `onConfirmClick`, `onUpdateModelValue`) and sit together in one contiguous block within the functions group, apart from plain helpers.

## Props, emits, v-model

- Interface is named `Prop` (never `Props`). Use `const prop = defineProps<Prop>()` and reference `prop.xxx` in script and template. Never destructure props, even with Vue 3.5+.
- Interface is named `Emit`, tuple shape: `{ 'update:modelValue': [value: boolean] }`; `const emit = defineEmits<Emit>()`.
- Never call `emit(...)` inline in a template. Write a named handler in script and bind it. The same applies to native listeners that carry real logic.
- Use `defineModel()` for component `v-model`. A consumer that must intercept before acting (e.g. a confirmation dialog) may bind `:model-value`/`@update:model-value` explicitly.

## Template

- No bare mustache text on its own line: wrap in `<span>{{ x }}</span>` once the body wraps onto its own line. A body on the same line as its tags needs no wrapper.
- One mustache per text run: `` {{ `${a} - ${b}` }} ``, not `{{ a }} - {{ b }}`.
- Mustache spacing: one space inside the braces (`{{ a }}`), none between tag and braces (`<span>{{ a }}</span>`). Hardcoded static text gets a space on both sides (`<span> 123 </span>`). No doubled whitespace anywhere in a template.
- Self-close every tag without content: `<v-divider />`, `<v-icon icon="mdi-check" />`.
- No static inline `style="..."`. Use the component's own props (`width`, `maxWidth`, ...) or a scoped class. Only a dynamic `:style` bound to a runtime value is allowed.
- Component casing: PascalCase for this project's own components (`<BookCard>`); Vuetify components stay kebab-case (`<v-card>`, never `<VCard>`); other third-party components keep the casing their library publishes.
- Grid: one `v-row` per grid section, divided by `v-col`s. Separate groups of columns (even from different `v-for`s) are sibling `v-col` blocks in the same `v-row`; wrap each group in `<template v-for="..." :key="...">` and keep `v-for`/`:key` off the `v-col`. A new `v-row` only for a genuinely separate section of the page.
- `v-col` takes only grid props (`cols`/`sm`/`md`/`lg`/`xl`/`offset`/`order`). Put spacing/utility classes on the element inside it.
- Images are always `.webp` (never `.png`/`.jpg`/`.jpeg`), except URLs a third-party service fixes in its own format.

## Attributes

- Order on a tag: directives/`v-model` → `id`/`ref` → bound (`:foo`) → static (`foo="..."`) → events (`@foo`). Among static attributes, `class` comes first *(by hand)*. Trust `--fix` for placement of anything with its own category slot.
- Attributes per line follow the ESLint limit (7). At or under the limit: one line, however long. One over: every attribute on its own line *(by hand; ESLint never collapses or expands for you)*.

## `class="..."` order

1. This component's own `custom-` BEM classes
2. Display/layout utilities (`d-flex`, `align-center`, `justify-center`, `flex-shrink-0`, ...)
3. Everything else (`text-caption`, `rounded-lg`, `h-100`, ...)
4. Margin/padding last, clockwise: top → right → bottom → left (`mt-* mr-* mb-* ml-*`); `mx-*`/`px-*` stand for right + left

`:class` bindings are a separate attribute and are not part of this order. Every class a component defines itself starts with `custom-` (`custom-book-card`, not `book-card`); framework utilities do not.

## `<style scoped>`

- No blank lines anywhere in the block, including between nested rules *(by hand)*.
- BEM with the `custom-` prefix, written with SCSS `&__element` / `&--modifier` so the compiled selector stays flat (`.custom-book-card__media`), independent of DOM depth.
- Use `--modifier` only when layout or behavior changes, not for colors/states that a Vuetify utility class or a dynamic `:class` already covers.
