<script lang="ts">
  let {
    label,
    options,
    value = $bindable<string[]>([]),
  }: { label: string; options: { id: string; title: string }[]; value: string[] } = $props();
</script>

<fieldset class="tf-choices">
  <legend>{label}</legend>{#each options as option}<label
      ><input type="checkbox" value={option.id} bind:group={value} /><span dir="auto"
        >{option.title}</span
      ></label
    >{/each}
</fieldset>
