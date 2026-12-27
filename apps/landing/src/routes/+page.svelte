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

<div class="relative h-screen w-screen overflow-hidden bg-[#0B0E14] text-[#FF5500] font-mono">
    <div class="h-full w-full whitespace-pre text-[10px] leading-[14px] flex items-center justify-center opacity-70">
        {asciiGenerator.asciiString}
    </div>
    
    <div class="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E14]/55 backdrop-blur-[2px]">
        <h1 class="text-5xl sm:text-6xl font-bold tracking-tighter text-white mb-8">HJUJGFG.SCOT</h1>
        <a 
            href="https://tools.hjujgfg.scot" 
            class="px-8 py-4 border-2 border-[#FF5500] bg-[#FF5500]/10 text-white font-bold tracking-wider hover:bg-[#FF5500] hover:text-[#0B0E14] transition-all text-xl"
        >
            EXPLORE TOOLS
        </a>
    </div>
</div>
