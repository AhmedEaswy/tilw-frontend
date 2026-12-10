<script setup lang="ts">
/**
 * A list with nothing to show after a search or a filter, drawn as a prompter with nothing to read: a faded line
 * above (what was asked: the query, the filter), one reading line on the cue band between two cue wedges, a hint
 * under it and the way back in the default slot. The logo above looks, sleeps or drops in to match.
 */
import type { LogoMotionName } from '~/utils/logoMotion'

const props = defineProps<{ line: string; before?: string; after?: string; motion?: LogoMotionName }>()
const every = computed(() => (['pen', 'drop', 'blink', 'glass'].includes(props.motion ?? 'blink') ? 5 : 0))
</script>

<template>
  <section class="ui-empty-prompter" role="status">
    <LogoMotion class="ui-empty-prompter__mark" :motion="motion ?? 'blink'" :width="58" :every="every" />
    <p v-if="before" class="ui-empty-prompter__before">{{ before }}</p>
    <div class="ui-empty-prompter__line">
      <span class="ui-empty-prompter__cue" aria-hidden="true" />
      <p>{{ line }}</p>
      <span class="ui-empty-prompter__cue ui-empty-prompter__cue--end" aria-hidden="true" />
    </div>
    <p v-if="after" class="ui-empty-prompter__after">{{ after }}</p>
    <div v-if="$slots.default" class="ui-empty-prompter__action"><slot /></div>
  </section>
</template>
