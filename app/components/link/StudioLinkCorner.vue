<script setup lang="ts">
/**
 * Feature 004: the link indicator in a studio masthead (rehearse, record) with the waiting request under it.
 * Sits in the header's .tool-group; the page drives it with useStudioLink.
 */
import type { LinkStatus } from '~/services/link/host'
import type { StudioLinkRequest } from '~/composables/useStudioLink'

defineProps<{ status: LinkStatus; badge: boolean; expanded: boolean; request: StudioLinkRequest | null }>()
defineEmits<{ toggle: []; accept: []; decline: [] }>()
const indicator = ref<{ $el: HTMLElement }>()
defineExpose({ focus: () => indicator.value?.$el.focus() })
</script>

<template>
  <div class="studio-link-corner">
    <LinkIndicator
      ref="indicator"
      :status="status"
      :badge="badge"
      :expanded="expanded"
      @open="$emit('toggle')"
    />
    <LinkRequest
      v-if="request"
      :kind="request.kind"
      :name="request.kind === 'remote' ? request.name : undefined"
      :player="request.kind === 'roles' ? request.player : undefined"
      :expires-at="request.expiresAt"
      @accept="$emit('accept')"
      @decline="$emit('decline')"
    />
  </div>
</template>
