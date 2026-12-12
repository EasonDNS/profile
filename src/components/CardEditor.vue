<template>
  <Teleport to="body">
    <div ref="maskRef" class="card-editor-mask" @click.self="close" @wheel.prevent>
      <div
        ref="panelRef"
        class="card-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-editor-title"
        @wheel.stop
      >
        <div class="editor-grid" aria-hidden="true"></div>
        <div class="editor-scan" aria-hidden="true"></div>

        <header class="editor-head">
          <div class="editor-kicker">
            <span class="editor-dot"></span>
            EDIT // NODE
          </div>
          <h3 id="card-editor-title">{{ form.title || '未命名站点' }}</h3>
          <button class="editor-close" type="button" aria-label="关闭" @click="close">×</button>
        </header>

        <form class="editor-form" @submit.prevent="save">
          <div class="editor-field">
            <label for="ce-title"><span>01</span> 标题</label>
            <input
              id="ce-title"
              ref="titleRef"
              v-model="form.title"
              maxlength="40"
              placeholder="站点名称"
              autocomplete="off"
            />
          </div>

          <div class="editor-row">
            <div class="editor-field">
              <label for="ce-url"><span>02</span> 链接</label>
              <input
                id="ce-url"
                v-model="form.url"
                placeholder="https://example.com"
                autocomplete="off"
                spellcheck="false"
              />
            </div>

            <div class="editor-field">
              <label for="ce-section"><span>03</span> 所属分区</label>
              <select id="ce-section" v-model="form.section">
                <option v-for="name in sectionOptions" :key="name" :value="name">{{ name }}</option>
              </select>
            </div>
          </div>

          <div class="editor-field">
            <label for="ce-desc"><span>04</span> 描述</label>
            <textarea
              id="ce-desc"
              v-model="form.desc"
              rows="3"
              maxlength="120"
              placeholder="一句话介绍这个站点…"
            ></textarea>
          </div>

          <div class="editor-field">
            <label for="ce-logo"><span>05</span> Logo 地址</label>
            <div class="logo-input-row">
              <div class="logo-preview">
                <img
                  v-if="logoSrc && !logoBroken"
                  :src="logoSrc"
                  alt=""
                  @error="logoBroken = true"
                />
                <span v-else>{{ initial }}</span>
              </div>
              <input
                id="ce-logo"
                v-model="form.logo"
                placeholder="https://… 或 /file/uploads/…"
                autocomplete="off"
                spellcheck="false"
              />
            </div>
          </div>

          <p v-if="error" class="editor-error">{{ error }}</p>

          <div class="editor-actions">
            <span class="editor-note">修改保存在本机浏览器</span>
            <button type="button" class="btn-ghost" @click="close">取消</button>
            <button type="submit" class="btn-save" :disabled="saving">
              <span v-if="!saving">保存修改</span>
              <span v-else class="btn-loading"><i></i>写入中</span>
            </button>
          </div>
        </form>

        <div v-if="saving" class="editor-loading">
          <div class="loader-orbit"><span></span><span></span><span></span></div>
          <div class="loader-title">SYNCING NODE</div>
          <div class="loader-bar"><i :style="{ width: `${progress}%` }"></i></div>
          <div class="loader-hint">正在写入本机覆盖层…</div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { gsap } from 'gsap'
import type { ISiteLink } from '@/stores/IStoreType'

defineOptions({ name: 'CardEditor' })

const props = defineProps<{
  link: ISiteLink
  sectionName: string
  sections: string[]
}>()

const emit = defineEmits<{
  close: []
  save: [
    payload: {
      title: string
      url: string
      desc: string
      logo: string
      section: string
    }
  ]
}>()

const form = reactive({
  title: props.link.title ?? '',
  url: props.link.url ?? '',
  desc: props.link.desc ?? '',
  logo: props.link.logo ?? '',
  section: props.sectionName ?? ''
})

const maskRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const titleRef = ref<HTMLInputElement | null>(null)
const error = ref('')
const saving = ref(false)
const closing = ref(false)
const progress = ref(0)
const logoBroken = ref(false)

let ctx: ReturnType<typeof gsap.context> | null = null
let previousOverflow = ''
const timers: number[] = []

const sectionOptions = computed(() => {
  const list = [...props.sections]
  if (props.sectionName && !list.includes(props.sectionName)) list.unshift(props.sectionName)
  return list
})

const initial = computed(() => (form.title || '?').charAt(0))

const logoSrc = computed(() => {
  const path = (form.logo ?? '').trim()
  if (!path) return ''
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path
  return '/' + path.replace(/^\.?\//, '')
})

watch(
  () => form.logo,
  () => {
    logoBroken.value = false
  }
)

watch(
  form,
  () => {
    if (error.value) error.value = ''
  },
  { deep: true }
)

const schedule = (fn: () => void, delay: number) => {
  const id = window.setTimeout(fn, delay)
  timers.push(id)
}

const validate = (): string => {
  if (!form.title.trim()) return '标题不能为空'
  if (!form.url.trim()) return '链接不能为空'
  if (!/^(https?:\/\/|\/)/i.test(form.url.trim())) {
    return '链接需要以 http(s):// 或 / 开头'
  }
  return ''
}

const close = () => {
  if (saving.value || closing.value) return
  closing.value = true

  const timeline = gsap.timeline({
    onComplete: () => emit('close')
  })
  if (panelRef.value) {
    timeline.to(panelRef.value, {
      opacity: 0,
      scale: 0.94,
      y: 12,
      duration: 0.24,
      ease: 'power2.in'
    })
  }
  if (maskRef.value) {
    timeline.to(maskRef.value, { opacity: 0, duration: 0.2 }, 0)
  }
  if (!panelRef.value && !maskRef.value) emit('close')
}

const save = () => {
  if (saving.value || closing.value) return
  error.value = validate()
  if (error.value) return

  saving.value = true
  progress.value = 0
  schedule(() => {
    progress.value = 100
  }, 30)
  schedule(() => {
    emit('save', {
      title: form.title.trim(),
      url: form.url.trim(),
      desc: form.desc.trim(),
      logo: form.logo.trim(),
      section: form.section
    })
    saving.value = false
    close()
  }, 680)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    save()
  }
}

onMounted(() => {
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown)

  nextTick(() => {
    titleRef.value?.focus()
    titleRef.value?.select()

    if (!panelRef.value) return
    ctx = gsap.context(() => {
      if (maskRef.value) {
        gsap.from(maskRef.value, { opacity: 0, duration: 0.28, ease: 'power2.out' })
      }
      gsap.from(panelRef.value, {
        opacity: 0,
        scale: 0.94,
        y: 18,
        duration: 0.5,
        ease: 'expo.out'
      })
      gsap.from('.editor-field, .editor-actions', {
        opacity: 0,
        y: 12,
        duration: 0.35,
        stagger: 0.05,
        delay: 0.12,
        ease: 'power2.out'
      })
    }, panelRef.value)
  })
})

onBeforeUnmount(() => {
  timers.forEach((id) => window.clearTimeout(id))
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = previousOverflow
  ctx?.revert()
})
</script>

<style scoped>
.card-editor-mask {
  position: fixed;
  inset: 0;
  z-index: 4000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 28%, rgba(28, 63, 102, 0.45), transparent 55%),
    rgba(3, 7, 15, 0.82);
  backdrop-filter: blur(10px);
}

.card-editor {
  --ce-cyan: #5ee7ff;
  --ce-blue: #3b82f6;
  --ce-purple: #8b5cf6;
  position: relative;
  width: min(620px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  border-radius: 18px;
  border: 1px solid rgba(94, 231, 255, 0.26);
  background: linear-gradient(158deg, rgba(12, 23, 39, 0.99), rgba(5, 10, 19, 0.99));
  box-shadow:
    0 34px 90px rgba(0, 0, 0, 0.6),
    0 0 0 1px rgba(94, 231, 255, 0.06) inset,
    0 0 70px rgba(56, 189, 248, 0.1);
  color: #d9f7ff;
  font-family: Inter, 'Helvetica Neue', 'PingFang SC', 'Microsoft YaHei', Arial, sans-serif;
}

.card-editor::before,
.card-editor::after {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  border-color: var(--ce-cyan);
  border-style: solid;
  opacity: 0.7;
  pointer-events: none;
}

.card-editor::before {
  top: 10px;
  left: 10px;
  border-width: 1px 0 0 1px;
}

.card-editor::after {
  right: 10px;
  bottom: 10px;
  border-width: 0 1px 1px 0;
}

.editor-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(94, 231, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(94, 231, 255, 0.045) 1px, transparent 1px);
  background-size: 34px 34px;
  mask-image: radial-gradient(circle at 50% 20%, #000 0%, transparent 78%);
  pointer-events: none;
}

.editor-scan {
  position: absolute;
  left: 8%;
  right: 8%;
  top: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(94, 231, 255, 0.7), transparent);
  box-shadow: 0 0 18px rgba(94, 231, 255, 0.55);
  animation: ce-scan 4.2s linear infinite;
  pointer-events: none;
}

@keyframes ce-scan {
  0% {
    top: 8%;
    opacity: 0;
  }
  12% {
    opacity: 0.75;
  }
  88% {
    opacity: 0.75;
  }
  100% {
    top: 92%;
    opacity: 0;
  }
}

.editor-head {
  position: relative;
  z-index: 1;
  padding: 26px 28px 16px;
}

.editor-kicker {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.22em;
  color: rgba(94, 231, 255, 0.78);
}

.editor-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ce-cyan);
  box-shadow: 0 0 10px var(--ce-cyan);
  animation: ce-pulse 1.8s ease-in-out infinite;
}

@keyframes ce-pulse {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

.editor-head h3 {
  margin: 10px 0 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: #f2fdff;
  text-shadow: 0 0 24px rgba(94, 231, 255, 0.18);
}

.editor-close {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 30px;
  height: 30px;
  border: 1px solid rgba(94, 231, 255, 0.18);
  border-radius: 8px;
  background: rgba(94, 231, 255, 0.04);
  color: #8fb6c9;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    transform 0.2s ease;
}

.editor-close:hover {
  color: #fff;
  border-color: rgba(94, 231, 255, 0.55);
  background: rgba(94, 231, 255, 0.12);
  transform: rotate(90deg);
}

.editor-form {
  position: relative;
  z-index: 1;
  padding: 4px 28px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor-row {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 14px;
}

.editor-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.editor-field label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: #6f8aa6;
  text-transform: uppercase;
}

.editor-field label span {
  color: rgba(94, 231, 255, 0.55);
}

.editor-field input,
.editor-field select,
.editor-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid rgba(94, 231, 255, 0.16);
  background: rgba(4, 12, 23, 0.78);
  color: #d9f7ff;
  font-size: 13px;
  line-height: 1.5;
  font-family: inherit;
  outline: none;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.editor-field textarea {
  resize: vertical;
  min-height: 76px;
  max-height: 150px;
}

.editor-field input::placeholder,
.editor-field textarea::placeholder {
  color: #4c6377;
}

.editor-field input:focus,
.editor-field select:focus,
.editor-field textarea:focus {
  border-color: rgba(94, 231, 255, 0.72);
  background: rgba(7, 20, 34, 0.9);
  box-shadow:
    0 0 0 3px rgba(94, 231, 255, 0.08),
    0 0 22px rgba(94, 231, 255, 0.12);
}

.editor-field select {
  appearance: none;
  cursor: pointer;
  padding-right: 34px;
  background-image:
    linear-gradient(45deg, transparent 50%, #5ee7ff 50%),
    linear-gradient(135deg, #5ee7ff 50%, transparent 50%);
  background-position:
    calc(100% - 17px) calc(50% - 2px),
    calc(100% - 12px) calc(50% - 2px);
  background-size:
    5px 5px,
    5px 5px;
  background-repeat: no-repeat;
}

.editor-field select option {
  background: #0b1624;
  color: #d9f7ff;
}

.logo-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-preview {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid rgba(94, 231, 255, 0.2);
  background: rgba(94, 231, 255, 0.05);
  color: var(--ce-cyan);
  font-weight: 600;
  overflow: hidden;
}

.logo-preview img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.editor-error {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(255, 99, 132, 0.35);
  background: rgba(255, 99, 132, 0.08);
  color: #ff9db1;
  font-size: 12px;
}

.editor-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
}

.editor-note {
  flex: 1 1 auto;
  font-size: 11px;
  color: #5d7488;
}

.btn-ghost,
.btn-save {
  border-radius: 9px;
  padding: 9px 16px;
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.btn-ghost {
  border: 1px solid rgba(143, 182, 201, 0.24);
  background: transparent;
  color: #9bb4c5;
}

.btn-ghost:hover {
  border-color: rgba(143, 182, 201, 0.55);
  color: #d9f7ff;
}

.btn-save {
  border: 1px solid rgba(94, 231, 255, 0.55);
  background: linear-gradient(120deg, #5ee7ff, #3b82f6);
  color: #04121f;
  font-weight: 700;
  box-shadow: 0 8px 24px rgba(56, 189, 248, 0.28);
}

.btn-save:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow:
    0 12px 30px rgba(56, 189, 248, 0.42),
    0 0 24px rgba(94, 231, 255, 0.28);
}

.btn-save:active:not(:disabled) {
  transform: translateY(0) scale(0.98);
}

.btn-save:disabled {
  opacity: 0.7;
  cursor: wait;
}

.btn-loading {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-loading i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(4, 18, 31, 0.25);
  border-top-color: #04121f;
  animation: ce-spin 0.7s linear infinite;
}

@keyframes ce-spin {
  to {
    transform: rotate(360deg);
  }
}

.editor-loading {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-radius: 18px;
  background: rgba(4, 9, 16, 0.86);
  backdrop-filter: blur(7px);
}

.loader-orbit {
  position: relative;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  border: 1px solid rgba(94, 231, 255, 0.18);
}

.loader-orbit span {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 50%;
  background: var(--ce-cyan);
  box-shadow: 0 0 12px var(--ce-cyan);
  animation: ce-orbit 1.2s linear infinite;
}

.loader-orbit span:nth-child(2) {
  background: var(--ce-purple);
  box-shadow: 0 0 12px var(--ce-purple);
  animation-delay: -0.4s;
}

.loader-orbit span:nth-child(3) {
  background: var(--ce-blue);
  box-shadow: 0 0 12px var(--ce-blue);
  animation-delay: -0.8s;
}

@keyframes ce-orbit {
  from {
    transform: rotate(0deg) translateX(26px) rotate(0deg);
  }
  to {
    transform: rotate(360deg) translateX(26px) rotate(-360deg);
  }
}

.loader-title {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.28em;
  color: var(--ce-cyan);
}

.loader-bar {
  width: min(260px, 70%);
  height: 3px;
  border-radius: 999px;
  background: rgba(94, 231, 255, 0.12);
  overflow: hidden;
}

.loader-bar i {
  display: block;
  height: 100%;
  width: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, #5ee7ff, #8b5cf6);
  box-shadow: 0 0 12px rgba(94, 231, 255, 0.7);
  transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.loader-hint {
  font-size: 11px;
  color: #6f8aa6;
}

@media (max-width: 640px) {
  .card-editor-mask {
    padding: 12px;
  }

  .card-editor {
    max-height: calc(100vh - 24px);
    border-radius: 14px;
  }

  .editor-head {
    padding: 22px 20px 14px;
  }

  .editor-form {
    padding: 4px 20px 20px;
  }

  .editor-row {
    grid-template-columns: 1fr;
  }

  .editor-actions {
    flex-wrap: wrap;
  }

  .editor-note {
    flex-basis: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .editor-scan,
  .editor-dot,
  .loader-orbit span,
  .btn-loading i {
    animation: none;
  }
}
</style>
