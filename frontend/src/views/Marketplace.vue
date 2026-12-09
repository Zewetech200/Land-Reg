<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';
import { web3Service } from '../services/Web3Service';

interface Land {
  id: number;
  location: string;
  size: string;
  price: number;
  price_eth: number;
  description?: string;
  image_url?: string;
  seller_name: string;
  seller_phone?: string;
  seller_id?: number;
}

const router = useRouter();
const lands = ref<Land[]>([]);
const user = JSON.parse(localStorage.getItem('user') || '{}');
const selectedLand = ref<Land | null>(null);
const showModal = ref(false);

const fetchLands = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/lands');
    lands.value = response.data.lands;
  } catch (e) {
    console.error(e);
  }
};

const viewDetails = (land: Land) => {
  selectedLand.value = land;
  showModal.value = true;
};

const closeModal = () => {
  showModal.value = false;
  selectedLand.value = null;
};

const buyLand = async (landId: number) => {
  const land = lands.value.find(l => l.id === landId);
  if (!land) return;
  
  if (!confirm(`Are you sure you want to purchase this property for ${land.price_eth?.toFixed(6) || '0'} ETH (ZMW ${land.price.toLocaleString()})?`)) return;
  
  try {
    // 1. Buy on Blockchain
    console.log("Buying on Blockchain...");
    // Note: We are assuming the Blockchain ID matches the Database ID for now.
    // In a real app, we should store the blockchain_id in the DB and use that.
    // For this MVP, we'll assume they are synced or use the DB ID.
    // Also, price needs to be string for ethers.
    const receipt = await web3Service.buyLand(landId, (land.price_eth || 0).toString());
    console.log("Blockchain Transaction Receipt:", receipt);

    // 2. Update Backend
    await axios.post(`http://localhost:3000/api/lands/buy/${landId}`, { 
      buyer_id: user.id,
      buyer_tx_hash: receipt.hash 
    });
    
    // Show Transaction Details (as requested by user, showing "private key details" interpreted as Tx Hash/Owner)
    const buyerAddress = await web3Service.getSignerAddress();
    alert(`
      Property Purchased Successfully!
      
      Transaction Hash: ${receipt.hash}
      New Owner Address: ${buyerAddress}
      
      This serves as your digital contract.
    `);
    
    closeModal();
    fetchLands();
  } catch (e: any) {
    console.error(e);
    const errorMsg = e.response?.data?.error || e.message || e.toString();
    
    // Check if the error is due to the land already being purchased or unavailable
    if (
      errorMsg.includes('Land not registered') || 
      errorMsg.includes('already sold') || 
      errorMsg.includes('not available') || 
      errorMsg.includes('revert') ||
      errorMsg.includes('400')
    ) {
      alert('Purchase failed: Land is already purchased, refresh page');
    } else {
      alert('Purchase failed: ' + errorMsg);
    }
  }
};

const editLand = (landId: number) => {
  router.push(`/edit-land/${landId}`);
};

const isOwnProperty = (land: Land) => {
  return user.role === 'seller' && land.seller_id === user.id;
};

onMounted(() => {
  fetchLands();
  web3Service.listenForEvents(fetchLands);
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-6 py-8">
    <!-- Header -->
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-slate-900 mb-2">
        <i class="fa-solid fa-shop mr-2 text-blue-600"></i>
        Property Marketplace
      </h1>
      <p class="text-slate-600">Browse available properties in Ndola</p>
    </div>

    <!-- Empty State -->
    <div v-if="lands.length === 0" class="card-modern p-12 text-center">
      <i class="fa-solid fa-store-slash text-slate-300 text-6xl mb-4"></i>
      <p class="text-slate-500 text-lg">No properties available for sale at the moment.</p>
      <p class="text-slate-400 text-sm mt-2">Check back later for new listings!</p>
    </div>

    <!-- Properties Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div
        v-for="land in lands"
        :key="land.id"
        class="card-modern overflow-hidden hover:shadow-xl transition-all duration-300 cursor-pointer group"
        @click="viewDetails(land)"
      >
        <!-- Image -->
        <div class="relative h-56 overflow-hidden">
          <img
            v-if="land.image_url"
            :src="land.image_url"
            :alt="land.location"
            class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
          />
          <div v-else class="w-full h-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center">
            <i class="fa-solid fa-image text-blue-400 text-6xl"></i>
          </div>
          <!-- Price Badge -->
          <div class="absolute top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg">
            <p class="text-xs font-medium">ZMW</p>
            <p class="text-xl font-bold">{{ land.price.toLocaleString() }}</p>
            <p class="text-xs font-medium mt-1"><i class="fa-brands fa-ethereum mr-1"></i>{{ (land.price_eth || 0).toFixed(6) }} ETH</p>
          </div>
        </div>

        <!-- Info -->
        <div class="p-6">
          <h3 class="text-xl font-bold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">
            {{ land.location }}
          </h3>
          <p v-if="land.description" class="text-sm text-slate-600 mb-4 line-clamp-2">
            {{ land.description }}
          </p>
          <div class="space-y-2 mb-4">
            <p class="text-sm text-slate-600"><i class="fa-solid fa-ruler-combined mr-2 text-slate-400"></i>{{ land.size }}</p>
            <p class="text-sm text-slate-600"><i class="fa-solid fa-user mr-2 text-slate-400"></i>{{ land.seller_name }}</p>
          </div>

          <!-- Action Buttons -->
          <div v-if="isOwnProperty(land)" class="w-full">
            <button @click.stop="editLand(land.id)" class="w-full px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium">
              <i class="fa-solid fa-edit mr-1"></i>Edit Property
            </button>
          </div>
          <div v-else-if="user.role === 'admin'" class="w-full text-center py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
            <i class="fa-solid fa-shield-check mr-1"></i>Admin View
          </div>
          <button v-else-if="user.role === 'buyer'" @click.stop="buyLand(land.id)" class="w-full btn-primary">
            <i class="fa-solid fa-shopping-cart mr-2"></i>Buy Now
          </button>
          <button v-else class="w-full btn-secondary">
            <i class="fa-solid fa-eye mr-2"></i>View Details
          </button>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <div v-if="showModal && selectedLand" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" @click.self="closeModal">
      <div class="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <!-- Header -->
        <div class="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
          <h2 class="text-2xl font-bold text-slate-900">Property Details</h2>
          <button @click="closeModal" class="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors">
            <i class="fa-solid fa-times text-slate-600 text-xl"></i>
          </button>
        </div>

        <!-- Content -->
        <div class="p-6">
          <div class="mb-6 rounded-xl overflow-hidden">
            <img v-if="selectedLand.image_url" :src="selectedLand.image_url" :alt="selectedLand.location" class="w-full h-96 object-cover" />
            <div v-else class="w-full h-96 bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center">
              <i class="fa-solid fa-image text-blue-400 text-8xl"></i>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <h3 class="text-2xl font-bold text-slate-900 mb-4">{{ selectedLand.location }}</h3>
              <div class="space-y-3">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <i class="fa-solid fa-tag text-blue-600"></i>
                  </div>
                  <div>
                    <p class="text-sm text-slate-600"><strong>Price:</strong> ZMW {{ selectedLand.price.toLocaleString() }}</p>
                    <p class="text-xs text-blue-600"><i class="fa-brands fa-ethereum mr-1"></i>{{ (selectedLand.price_eth || 0).toFixed(6) }} ETH</p>
                  </div>
                </div>
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <i class="fa-solid fa-ruler-combined text-green-600"></i>
                  </div>
                  <p class="text-sm text-slate-600"><strong>Size:</strong> {{ selectedLand.size }}</p>
                </div>
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <i class="fa-solid fa-user text-indigo-600"></i>
                  </div>
                  <p class="text-sm text-slate-600"><strong>Seller:</strong> {{ selectedLand.seller_name }}</p>
                </div>
                <div class="flex items-center gap-3" v-if="selectedLand.seller_phone">
                  <div class="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <i class="fa-solid fa-phone text-purple-600"></i>
                  </div>
                  <p class="text-sm text-slate-600"><strong>Phone:</strong> {{ selectedLand.seller_phone }}</p>
                </div>
                <div class="flex items-center gap-3" v-if="selectedLand.description">
                  <div class="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                    <i class="fa-solid fa-align-left text-gray-600"></i>
                  </div>
                  <p class="text-sm text-slate-600"><strong>Description:</strong> {{ selectedLand.description }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Actions -->
          <div class="flex gap-4 pt-6 border-t border-slate-200">
            <template v-if="isOwnProperty(selectedLand)">
              <button @click="editLand(selectedLand.id)" class="flex-1 btn-primary py-3 text-lg">
                <i class="fa-solid fa-edit mr-2"></i>Edit Property
              </button>
            </template>
            <template v-else-if="user.role === 'admin'">
              <div class="flex-1 bg-blue-50 text-blue-700 py-3 px-6 rounded-lg text-center text-lg font-medium">
                <i class="fa-solid fa-shield-check mr-2"></i>Admin Mode
              </div>
            </template>
            <button v-else-if="user.role === 'buyer'" @click="buyLand(selectedLand.id)" class="flex-1 btn-primary py-3 text-lg">
              <i class="fa-solid fa-shopping-cart mr-2"></i>Purchase Property
            </button>
            <button @click="closeModal" class="btn-secondary py-3 px-6">
              <i class="fa-solid fa-times mr-2"></i>Close
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
