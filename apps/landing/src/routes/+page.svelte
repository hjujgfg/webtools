<script lang="ts">
    import { asciiGenerator } from '@webtools/shared/ascii';
    import { onMount } from 'svelte';
    
    onMount(() => {
        asciiGenerator.init();
        const img = new Image();
        img.onload = () => {
            asciiGenerator.setImage(img);
            asciiGenerator.startAnimation();
        };
        img.src = '/ascii-default.jpg';
    });
</script>

<svelte:head>
	<title>hjujgfg.scot</title>
</svelte:head>

<div class="relative h-screen w-screen overflow-hidden bg-black text-green-500 font-mono">
    <div class="h-full w-full whitespace-pre text-[10px] leading-[14px] flex items-center justify-center">
        {asciiGenerator.asciiString}
    </div>
    
    <div class="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px]">
        <h1 class="text-6xl font-bold tracking-tighter text-white mb-8">HJUJGFG.SCOT</h1>
        <a 
            href="https://tools.hjujgfg.scot" 
            class="px-8 py-4 border-2 border-white text-white font-bold hover:bg-white hover:text-black transition-all text-xl"
        >
            EXPLORE TOOLS
        </a>
    </div>
</div>
