<script setup lang="ts">

import { ref, onMounted, onUnmounted } from 'vue';
import slide1 from '../assets/slideshow/slide1.png';
import slide2 from '../assets/slideshow/slide2.png';
import slide3 from '../assets/slideshow/slide3.png';
import slide4 from '../assets/slideshow/slide4.png';

const currentSlide = ref(0);
const backgrounds = [slide1, slide2, slide3, slide4];

let intervalId: any;

const nextSlide = () => {
  currentSlide.value = (currentSlide.value + 1) % backgrounds.length;
};

const setSlide = (index: number) => {
  currentSlide.value = index;
  if (intervalId) clearInterval(intervalId);
  intervalId = setInterval(nextSlide, 5000);
};

onMounted(() => {
  intervalId = setInterval(nextSlide, 5000);
});

onUnmounted(() => {
  if (intervalId) clearInterval(intervalId);
});
</script>

<template>
  <div class="flex flex-col w-full">
    <!-- Hero Section with Slideshow -->
    <div class="relative h-[85vh] flex items-center justify-center text-center px-6 overflow-hidden">
      <!-- Slideshow Background -->
      <div class="absolute inset-0 w-full h-full">
        <transition-group name="fade">
          <div 
            v-for="(image, index) in backgrounds" 
            :key="image"
            v-show="currentSlide === index"
            class="absolute inset-0 w-full h-full bg-cover bg-center transition-transform duration-[10000ms] ease-linear"
            :class="{ 'scale-110': currentSlide === index, 'scale-100': currentSlide !== index }"
            :style="{ backgroundImage: `url(${image})` }"
          ></div>
        </transition-group>
        <!-- Darker Overlay for Better Contrast -->
        <div class="absolute inset-0 bg-gradient-to-br from-slate-900/80 via-slate-900/60 to-slate-900/80 mix-blend-multiply"></div>
      </div>

      <!-- Hero Content -->
      <div class="relative z-10 max-w-5xl mx-auto">
        <div class="inline-block px-6 py-2 mb-8 rounded-full bg-white/5 backdrop-blur-md text-blue-100 font-semibold text-sm border border-white/10 shadow-lg ring-1 ring-white/5">
          <span class="w-2 h-2 rounded-full bg-emerald-400 inline-block mr-2 animate-pulse"></span>
          Official Land Registry System
        </div>
        
        <h1 class="text-5xl md:text-7xl font-bold text-white mb-8 tracking-tight leading-tight drop-shadow-2xl">
          Secure Your Future in <br>
          <span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-emerald-300">Ndola City</span>
        </h1>
        
        <p class="text-xl md:text-2xl text-slate-200 mb-12 max-w-3xl mx-auto leading-relaxed font-light drop-shadow-md">
          Experience the seamless way to buy, sell, and verify land ownership. 
          Powered by blockchain technology for absolute security and transparency.
        </p>
        
        <div class="flex flex-col sm:flex-row gap-5 justify-center items-center">
          <router-link to="/register" class="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-bold text-lg px-10 py-4 rounded-xl shadow-xl shadow-blue-900/20 transition-all hover:scale-105 active:scale-95">
            Start Your Journey
          </router-link>
          <router-link to="/login" class="w-full sm:w-auto bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/20 font-bold text-lg px-10 py-4 rounded-xl transition-all hover:scale-105 active:scale-95">
            Access Portal
          </router-link>
        </div>
      </div>

      <!-- Professional Slide Indicators -->
      <div class="absolute bottom-[2px] left-0 right-0 gap-4 z-20 flex justify-center items-center">
        <button 
          v-for="(_, index) in backgrounds" 
          :key="index"
          @click="setSlide(index)"
          class="group relative h-3 transition-all duration-300 ease-in-out"
          :class="currentSlide === index ? 'w-12' : 'w-3 hover:w-6'"
          aria-label="Go to slide"
        >
          <span 
            class="absolute inset-0 rounded-full transition-colors duration-300 shadow-sm"
            :class="currentSlide === index ? 'bg-white' : 'bg-white/40 group-hover:bg-white/70'"
          ></span>
        </button>
      </div>
    </div>
    
    <!-- Features Grid -->
    <div class="py-24 bg-white container mx-auto px-6">
      <div class="max-w-6xl mx-auto">
        <div class="text-center mb-16">
          <h2 class="text-3xl font-bold text-slate-900 mb-4">Why Choose Digital Registry?</h2>
          <p class="text-slate-600 max-w-2xl mx-auto text-lg">Experience the future of land ownership management with our cutting-edge platform.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div class="group p-8 rounded-2xl bg-white border border-slate-100 hover:border-blue-100 hover:shadow-xl transition-all duration-300 text-left">
            <div class="w-14 h-14 bg-blue-50 rounded-xl flex items-center justify-center mb-6 text-blue-600 group-hover:scale-110 transition-transform duration-300">
              <i class="fa-solid fa-shield-halved text-2xl"></i>
            </div>
            <h3 class="text-xl font-bold text-slate-900 mb-3">Verified Ownership</h3>
            <p class="text-slate-600 leading-relaxed">
              All land records are digitally verified and stored securely. Eliminate fraud with immutable blockchain records you can trust.
            </p>
          </div>
          
          <div class="group p-8 rounded-2xl bg-white border border-slate-100 hover:border-emerald-100 hover:shadow-xl transition-all duration-300 text-left">
            <div class="w-14 h-14 bg-emerald-50 rounded-xl flex items-center justify-center mb-6 text-emerald-600 group-hover:scale-110 transition-transform duration-300">
              <i class="fa-solid fa-handshake text-2xl"></i>
            </div>
            <h3 class="text-xl font-bold text-slate-900 mb-3">Transparent Sales</h3>
            <p class="text-slate-600 leading-relaxed">
              Buy and sell properties with complete transparency. View historical prices, ownership chains, and verify sellers instantly.
            </p>
          </div>
          
          <div class="group p-8 rounded-2xl bg-white border border-slate-100 hover:border-purple-100 hover:shadow-xl transition-all duration-300 text-left">
            <div class="w-14 h-14 bg-purple-50 rounded-xl flex items-center justify-center mb-6 text-purple-600 group-hover:scale-110 transition-transform duration-300">
              <i class="fa-solid fa-file-contract text-2xl"></i>
            </div>
            <h3 class="text-xl font-bold text-slate-900 mb-3">Digital Records</h3>
            <p class="text-slate-600 leading-relaxed">
              Access your property documents and transaction history anytime from your dashboard. No more lost paperwork or red tape.
            </p>
          </div>
        </div>
      </div>
    </div>
    
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 1s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
