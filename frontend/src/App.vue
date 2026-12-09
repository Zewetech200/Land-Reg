<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import { web3Service } from './services/Web3Service';
import axios from 'axios';

const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');
const walletAddress = ref<string>(user.wallet_address || '');

const isLoggedIn = computed(() => !!token);
const isMobileMenuOpen = ref(false);

const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  walletAddress.value = '';
  window.location.href = '/login';
};

const connectWallet = async () => {
  try {
    const address = await web3Service.connectWallet();
    walletAddress.value = address;
  } catch (error: any) {
    alert('Failed to connect wallet: ' + error.message);
  }
};

const linkWallet = async () => {
  try {
    const address = await web3Service.connectWallet();
    // Call backend to link
    await axios.post('http://localhost:3000/api/auth/link-wallet', {
      wallet_address: address,
      user_id: user.id
    });
    
    // Update local user
    user.wallet_address = address;
    localStorage.setItem('user', JSON.stringify(user));
    walletAddress.value = address;
    alert('Wallet linked successfully!');
  } catch (error: any) {
    alert('Failed to link wallet: ' + (error.response?.data?.error || error.message));
  }
};

onMounted(async () => {
  if (isLoggedIn.value) {
    // Check if wallet is still connected
    try {
      const address = await web3Service.getSignerAddress();
      if (user.wallet_address && address.toLowerCase() !== user.wallet_address.toLowerCase()) {
        // Wallet changed, logout
        logout();
      }
    } catch (e) {
      // Not connected
    }
  }

  if ((window as any).ethereum) {
    (window as any).ethereum.on('accountsChanged', (accounts: string[]) => {
      if (accounts.length === 0) {
        // Disconnected
        logout();
      } else if (user.wallet_address && accounts[0].toLowerCase() !== user.wallet_address.toLowerCase()) {
        // Account changed
        logout();
      }
    });
  }
});
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <!-- Wallet Linking Alert -->
    <div v-if="isLoggedIn && !walletAddress && user.role !== 'admin'" class="bg-yellow-50 border-b border-yellow-200 px-6 py-3">
      <div class="container mx-auto flex justify-between items-center">
        <div class="flex items-center gap-2 text-yellow-800">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <span class="font-medium">Action Required:</span>
          <span>Please link your MetaMask wallet to access all features.</span>
        </div>
        <button @click="linkWallet" class="px-4 py-1.5 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 text-sm font-medium transition-colors">
          Link Wallet Now
        </button>
      </div>
    </div>

    <!-- Professional Navigation -->
    <nav class="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
      <div class="container mx-auto px-6 h-16 flex justify-between items-center">
        <router-link :to="isLoggedIn ? '/dashboard' : '/'" class="flex items-center gap-2 cursor-pointer z-50">
          <div class="bg-blue-600 text-white p-2 rounded-lg">
            <i class="fa-solid fa-landmark text-lg"></i>
          </div>
          <span class="text-xl font-bold text-slate-900">Ndola Land Registry</span>
        </router-link>
        
        <!-- Desktop Menu -->
        <div class="hidden md:flex items-center space-x-8">
          <template v-if="isLoggedIn">
            <router-link to="/dashboard" class="nav-link" active-class="nav-link-active">
              <i class="fa-solid fa-chart-line mr-1"></i> Dashboard
            </router-link>
            <router-link to="/marketplace" class="nav-link" active-class="nav-link-active">
              <i class="fa-solid fa-shop mr-1"></i> Marketplace
            </router-link>
            
            <div class="flex items-center gap-4 pl-4 border-l border-slate-200">
              <button 
                v-if="walletAddress && user.role !== 'admin'"
                @click="connectWallet" 
                class="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all text-sm font-medium flex items-center gap-2"
              >
                <i class="fa-brands fa-ethereum"></i>
                {{ `${walletAddress.substring(0, 6)}...${walletAddress.substring(38)}` }}
              </button>
              <button 
                v-else-if="user.role !== 'admin'"
                @click="linkWallet" 
                class="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-all text-sm font-medium flex items-center gap-2"
              >
                <i class="fa-solid fa-link"></i> Link Wallet
              </button>

              <div class="flex items-center gap-2">
                <div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                   <i class="fa-solid fa-user"></i>
                </div>
                <span class="text-sm text-slate-600 font-medium hidden lg:inline">
                  {{ user.username }}
                </span>
              </div>
              
              <button @click="logout" class="text-sm text-slate-500 hover:text-red-600 font-medium transition-colors" title="Sign Out">
                <i class="fa-solid fa-right-from-bracket text-lg"></i>
              </button>
            </div>
          </template>
          <template v-else>
            <router-link to="/" class="nav-link" active-class="nav-link-active">
              <i class="fa-solid fa-house mr-1"></i> Home
            </router-link>
            <div class="flex items-center gap-4">
              <router-link to="/login" class="nav-link">Log In</router-link>
              <router-link to="/register" class="btn-primary py-2 px-6 text-sm shadow-lg shadow-blue-200">Get Started</router-link>
            </div>
          </template>
        </div>

        <!-- Mobile Hamburger Button -->
        <button @click="isMobileMenuOpen = !isMobileMenuOpen" class="md:hidden z-50 text-slate-700 hover:text-blue-600 transition-colors p-2">
          <i class="fa-solid text-2xl" :class="isMobileMenuOpen ? 'fa-xmark' : 'fa-bars'"></i>
        </button>
      </div>
    </nav>
    
    <!-- Mobile Menu Overlay -->
    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-[-10px]"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-[-10px]"
    >
      <div v-if="isMobileMenuOpen" class="fixed inset-0 z-40 bg-white/95 backdrop-blur-xl md:hidden pt-24 px-6 flex flex-col gap-6 overflow-y-auto">
        <template v-if="isLoggedIn">
          <div class="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
            <div class="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 text-xl shadow-sm">
               <i class="fa-solid fa-user"></i>
            </div>
            <div>
              <p class="font-bold text-slate-900">{{ user.username }}</p>
              <p class="text-xs text-slate-500 capitalize">{{ user.role }}</p>
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <h3 class="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Menu</h3>
            <router-link to="/dashboard" class="mobile-nav-link" active-class="mobile-nav-link-active" @click="isMobileMenuOpen = false">
              <i class="fa-solid fa-chart-line w-6"></i> Dashboard
            </router-link>
            <router-link to="/marketplace" class="mobile-nav-link" active-class="mobile-nav-link-active" @click="isMobileMenuOpen = false">
              <i class="fa-solid fa-shop w-6"></i> Marketplace
            </router-link>
          </div>

          <div class="mt-auto pb-8 border-t border-slate-100 pt-6 flex flex-col gap-4">
             <button 
                v-if="walletAddress && user.role !== 'admin'"
                @click="connectWallet" 
                class="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg shadow-blue-100 font-bold flex justify-center items-center gap-2"
              >
                <i class="fa-brands fa-ethereum"></i>
                {{ `${walletAddress.substring(0, 6)}...${walletAddress.substring(38)}` }}
              </button>
              <button 
                v-else-if="user.role !== 'admin'"
                @click="linkWallet" 
                class="w-full py-3 bg-slate-900 text-white rounded-xl font-bold flex justify-center items-center gap-2"
              >
                <i class="fa-solid fa-link"></i> Link Wallet
              </button>
              
              <button @click="logout" class="w-full py-3 text-red-600 bg-red-50 rounded-xl font-bold flex justify-center items-center gap-2">
                <i class="fa-solid fa-right-from-bracket"></i> Sign Out
              </button>
          </div>
        </template>
        
        <template v-else>
           <div class="flex flex-col gap-2 mt-4">
            <router-link to="/" class="mobile-nav-link" active-class="mobile-nav-link-active" @click="isMobileMenuOpen = false">
              <i class="fa-solid fa-house w-6"></i> Home
            </router-link>
            <router-link to="/marketplace" class="mobile-nav-link" active-class="mobile-nav-link-active" @click="isMobileMenuOpen = false">
              <i class="fa-solid fa-shop w-6"></i> Properties
            </router-link>
          </div>

          <div class="mt-auto pb-8 flex flex-col gap-4">
            <router-link to="/login" class="w-full py-4 text-center text-slate-700 font-bold bg-slate-100 rounded-xl" @click="isMobileMenuOpen = false">
              Log In
            </router-link>
            <router-link to="/register" class="w-full py-4 text-center text-white font-bold bg-blue-600 rounded-xl shadow-lg shadow-blue-200" @click="isMobileMenuOpen = false">
              Get Started
            </router-link>
          </div>
        </template>
      </div>
    </transition>
    
    <!-- Main Content Area -->
    <main class="flex-grow">
      <router-view />
    </main>
    
    <!-- Simple Footer -->
    <footer class="bg-white border-t border-slate-200 py-6 mt-auto">
      <div class="container mx-auto px-6 text-center text-slate-500 text-sm">
        &copy; 2026 Ministry of Lands, Ndola District. All rights reserved.
      </div>
    </footer>
  </div>
</template>

<style>
.mobile-nav-link {
  @apply flex items-center gap-4 px-4 py-3 text-slate-600 font-medium rounded-xl transition-all duration-200 hover:bg-slate-50;
}

.mobile-nav-link-active {
  @apply bg-blue-50 text-blue-600 font-bold;
}
</style>
