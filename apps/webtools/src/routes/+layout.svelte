<script lang="ts">
	import './layout.css';
	import { ModeWatcher } from 'mode-watcher';
	import Sidebar from '$lib/components/navigation/Sidebar.svelte';
	let { children } = $props();
</script>

<ModeWatcher defaultMode="dark" />
<Sidebar />
{@render children()}
