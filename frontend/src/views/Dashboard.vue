<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';
import { web3Service } from '../services/Web3Service'; // Import Web3Service

interface Land {
  id: number;
  location: string;
  size: string;
  price: string;
  description?: string;
  image_url?: string;
  status: string;
  seller_name?: string;
  buyer_name?: string;
  created_at?: string;
}


interface Certification {
  id: number;
  land_id: number;
  status: string;
  encrypted_deed_url?: string;
}

const router = useRouter();
const user = JSON.parse(localStorage.getItem('user') || '{}');
const lands = ref<Land[]>([]);

const stats = ref({
  soldLands: 0,
  availableLands: 0,
  totalRevenue: 0,
  myPurchases: 0,
  myListings: 0
});
const certifications = ref<Certification[]>([]);
const certLoading = ref(false);
const userPublicKey = ref(user.encryption_public_key || null);

// Integrity check state
const alteredLands = ref<Set<number>>(new Set());
const filedReports = ref<Set<number>>(new Set());
const reportingLandId = ref<number | null>(null);
const resolvedLands = ref<Map<number, { note: string; resolvedAt: string }>>(new Map());

const fetchLands = async () => {
  try {
    const response = await axios.get(`http://localhost:3000/api/lands/my-lands?user_id=${user.id}&role=${user.role}`);
    lands.value = response.data.lands;
    
    // Calculate stats for sellers
    if (user.role === 'seller') {
      stats.value.myListings = lands.value.length;
      stats.value.soldLands = lands.value.filter((l: Land) => l.status === 'sold').length;
      stats.value.availableLands = lands.value.filter((l: Land) => l.status === 'available').length;
      stats.value.totalRevenue = lands.value
        .filter((l: Land) => l.status === 'sold')
        .reduce((sum: number, l: Land) => sum + parseFloat(l.price), 0);
    }
    
    // Calculate stats for buyers
    if (user.role === 'buyer') {
      stats.value.myPurchases = lands.value.length;
      stats.value.totalRevenue = lands.value.reduce((sum: number, l: Land) => sum + parseFloat(l.price), 0);
    }

    // Auto-run integrity check for all owned lands
    checkAllIntegrity(lands.value);
  } catch (error) {
    console.error(error);
  }
};

// Silently checks integrity of all lands and flags tampered ones via the backend's isAltered flag
const checkAllIntegrity = async (landList: Land[]) => {
  const newAlteredSet = new Set<number>();
  const newResolvedMap = new Map<number, { note: string; resolvedAt: string }>();
  await Promise.all(
    landList.map(async (land) => {
      try {
        const res = await axios.get(`http://localhost:3000/api/lands/integrity-check/${land.id}`);
        const { isAltered, isResolved, resolutionNote, resolvedAt } = res.data;
        if (isAltered) {
          newAlteredSet.add(land.id);
        } else if (isResolved && resolutionNote) {
          // Not tampered anymore but has a resolved report — show green resolved notice
          newResolvedMap.set(land.id, { note: resolutionNote, resolvedAt });
        }
      } catch (e) {
        // Silently skip on error
      }
    })
  );
  alteredLands.value = newAlteredSet;
  resolvedLands.value = newResolvedMap;
};

const fileReport = async (landId: number, location: string) => {
  if (filedReports.value.has(landId)) return;
  reportingLandId.value = landId;
  try {
    await axios.post(`http://localhost:3000/api/lands/report-tampering/${landId}`, {
      user_id: user.id,
      role: user.role,
      message: `TAMPERING ALERT: Blockchain hash mismatch detected on Land #${landId} at "${location}". Reported by ${user.role} (${user.name}). Immediate investigation required.`
    });
    filedReports.value = new Set([...filedReports.value, landId]);
    alert(`✅ Report filed successfully!\n\nThe Ministry of Lands admin has been notified about the tampering of Land #${landId}. Keep a record of this incident.`);
  } catch (e: any) {
    if (e.response?.data?.alreadyFiled) {
      filedReports.value = new Set([...filedReports.value, landId]);
      alert('You have already filed a report for this land. The admin has been notified.');
    } else {
      alert('Failed to file report: ' + (e.response?.data?.error || e.message));
    }
  } finally {
    reportingLandId.value = null;
  }
};



const fetchCertifications = async () => {
  if (user.role !== 'buyer') return;
  try {
    const response = await axios.get(`http://localhost:3000/api/lands/my-certifications/${user.id}`);
    certifications.value = response.data.certifications;
  } catch (error) {
    console.error('Failed to fetch certifications:', error);
  }
};

const provideEncryptionKey = async () => {
  try {
    certLoading.value = true;
    const address = await web3Service.connectWallet();
    const publicKey = await web3Service.getEncryptionPublicKey(address);
    
    await axios.post('http://localhost:3000/api/auth/update-public-key', {
      user_id: user.id,
      public_key: publicKey
    });
    
    userPublicKey.value = publicKey;
    user.encryption_public_key = publicKey;
    localStorage.setItem('user', JSON.stringify(user));
    alert('Encryption public key successfully registered! The Ministry can now issue your title deed securely.');
  } catch (error: any) {
    console.error(error);
    alert('Failed to provide encryption key: ' + (error.message || error));
  } finally {
    certLoading.value = false;
  }
};

const viewTitleDeed = async (cert: Certification) => {
  if (!cert.encrypted_deed_url) return;
  
  try {
    certLoading.value = true;
    const address = await web3Service.connectWallet();
    
    // 1. Fetch encrypted file content
    const response = await axios.get(`http://localhost:3000/${cert.encrypted_deed_url}`, {
      responseType: 'text'
    });
    
    // 2. Decrypt using MetaMask
    const decryptedData = await web3Service.decryptData(response.data, address);
    
    // 3. Create a download or view link (assuming it was originally a data URL or simple text)
    // For this implementation, we assume the Admin encrypted the document as a Base64 string of the file
    if (decryptedData.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = decryptedData;
      link.download = `Title_Deed_Land_${cert.land_id}.pdf`;
      link.click();
    } else {
      // If it's just text or other format, show in new window
      const blob = new Blob([decryptedData], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    }
  } catch (error: any) {
    console.error(error);
    alert('Failed to decrypt title deed: ' + (error.message || error));
  } finally {
    certLoading.value = false;
  }
};

const deleteLand = async (landId: number) => {
  if (!confirm('Are you sure you want to delete this property? This action cannot be undone.')) return;
  
  try {
    await axios.delete(`http://localhost:3000/api/lands/${landId}`, {
      data: { seller_id: user.id }
    });
    alert('Property deleted successfully!');
    fetchLands();
  } catch (error: any) {
    alert(error.response?.data?.error || 'Failed to delete property');
  }
};

let integrityPollInterval: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  // Redirect admin to Admin Dashboard
  if (user.role === 'admin') {
    router.push('/admin');
    return;
  }

  fetchLands();
  if (user.role === 'buyer') {
    fetchCertifications();
  }

  // Poll integrity every 30 seconds so the alert appears even if the
  // admin simulates tampering while this dashboard is already open
  integrityPollInterval = setInterval(() => {
    if (lands.value.length > 0) {
      checkAllIntegrity(lands.value);
    }
  }, 30000);
});

onUnmounted(() => {
  if (integrityPollInterval) clearInterval(integrityPollInterval);
});
</script>

<template>
  <div class="max-w-7xl mx-auto px-6 py-8">
    <!-- Header -->
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-slate-900 mb-2">
        <i class="fa-solid fa-gauge-high mr-2 text-blue-600"></i>
        {{ user.role === 'admin' ? 'Admin Dashboard' : user.role === 'seller' ? 'Seller Dashboard' : 'Buyer Dashboard' }}
      </h1>
      <p class="text-slate-600">Welcome back, {{ user.name }}!</p>
    </div>

    <!-- ADMIN DASHBOARD -->


    <!-- SELLER DASHBOARD -->
    <div v-if="user.role === 'seller'">
      <!-- Stats Grid -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">My Listings</p>
              <p class="text-3xl font-bold text-slate-900">{{ stats.myListings }}</p>
            </div>
            <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-list text-blue-600 text-xl"></i>
            </div>
          </div>
        </div>

        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">Sold</p>
              <p class="text-3xl font-bold text-emerald-600">{{ stats.soldLands }}</p>
            </div>
            <div class="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-check-circle text-emerald-600 text-xl"></i>
            </div>
          </div>
        </div>

        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">Available</p>
              <p class="text-3xl font-bold text-blue-600">{{ stats.availableLands }}</p>
            </div>
            <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-store text-blue-600 text-xl"></i>
            </div>
          </div>
        </div>

        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">Total Earnings</p>
              <p class="text-3xl font-bold text-purple-600">{{ stats.totalRevenue.toLocaleString() }}</p>
              <p class="text-xs text-slate-500">ZMW</p>
            </div>
            <div class="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-wallet text-purple-600 text-xl"></i>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="card-modern p-6 mb-8">
        <h2 class="text-xl font-bold text-slate-900 mb-4">
          <i class="fa-solid fa-bolt mr-2"></i>Quick Actions
        </h2>
        <div class="flex gap-4">
          <router-link to="/add-land" class="btn-primary">
            <i class="fa-solid fa-plus mr-2"></i>Add New Property
          </router-link>
          <router-link to="/marketplace" class="btn-secondary">
            <i class="fa-solid fa-shop mr-2"></i>View Marketplace
          </router-link>
        </div>
      </div>

      <!-- My Properties -->
      <div class="card-modern p-6">
        <h2 class="text-xl font-bold text-slate-900 mb-4">
          <i class="fa-solid fa-building mr-2"></i>My Properties
        </h2>
        <div v-if="lands.length === 0" class="text-center py-12">
          <i class="fa-solid fa-inbox text-slate-300 text-5xl mb-4"></i>
          <p class="text-slate-500 mb-4">You haven't listed any properties yet.</p>
          <router-link to="/add-land" class="btn-primary">
            <i class="fa-solid fa-plus mr-2"></i>Add Your First Property
          </router-link>
        </div>
        <div v-else class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div
            v-for="land in lands"
            :key="land.id"
            :class="alteredLands.has(land.id) ? 'card-modern overflow-hidden border-2 border-red-500 shadow-red-200 shadow-lg' : 'card-modern overflow-hidden hover:shadow-lg transition-shadow'"
          >
            <!-- Property Image -->
            <div v-if="land.image_url" class="h-48 overflow-hidden">
              <img 
                :src="land.image_url" 
                :alt="land.location" 
                class="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div v-else class="h-48 bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
              <i class="fa-solid fa-image text-slate-400 text-5xl"></i>
            </div>
            
            <!-- Property Details -->
            <div class="p-6">
              <div class="flex justify-between items-start mb-4">
                <h3 class="text-lg font-bold text-slate-900">{{ land.location }}</h3>
                <span v-if="land.status === 'available'" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  <i class="fa-solid fa-circle-dot mr-1 text-[8px]"></i> Available
                </span>
                <span v-else-if="land.status === 'sold'" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                  <i class="fa-solid fa-circle-check mr-1"></i> Sold
                </span>
                <span v-else-if="land.status === 'pending'" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                  <i class="fa-solid fa-clock mr-1"></i> Pending Approval
                </span>
                <span v-else-if="land.status === 'rejected'" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                  <i class="fa-solid fa-ban mr-1"></i> Rejected
                </span>
              </div>
              
              <p v-if="land.description" class="text-sm text-slate-600 mb-4 line-clamp-2">
                {{ land.description }}
              </p>
              
              <div class="space-y-2 mb-4">
                <p class="text-sm text-slate-600">
                  <i class="fa-solid fa-ruler-combined mr-2 text-slate-400"></i>{{ land.size }}
                </p>
                <p class="text-sm text-slate-600">
                  <i class="fa-solid fa-user mr-2 text-slate-400"></i>Seller: {{ user.name }}
                </p>
                <p class="text-lg font-bold text-blue-600">
                  <i class="fa-solid fa-tag mr-2"></i>ZMW {{ parseFloat(land.price).toLocaleString() }}
                </p>
                <p v-if="land.buyer_name" class="text-sm text-slate-600">
                  <i class="fa-solid fa-user-check mr-2 text-emerald-500"></i>Buyer: {{ land.buyer_name }}
                </p>
                <p v-if="land.created_at" class="text-xs text-slate-500">
                  <i class="fa-solid fa-calendar mr-2 text-slate-400"></i>Listed: {{ new Date(land.created_at).toLocaleDateString() }}
                </p>
              </div>
              
              <!-- Tamper Alert Banner for Seller -->
              <div v-if="alteredLands.has(land.id)" class="mt-4 rounded-xl overflow-hidden border-2 border-red-500">
                <div class="bg-red-600 px-4 py-2 flex items-center gap-2">
                  <i class="fa-solid fa-shield-exclamation text-white text-base animate-pulse"></i>
                  <p class="text-white font-bold text-sm tracking-wide uppercase">⚠️ Transaction Tampered!</p>
                </div>
                <div class="bg-red-50 p-4">
                  <p class="text-sm font-semibold text-red-800 mb-1">This land transaction has been illegally altered.</p>
                  <p class="text-xs text-red-700 mb-3 leading-relaxed">
                    The blockchain hash for this property no longer matches the off-chain records — indicating that someone has modified the data outside of the blockchain. Both you (the seller) and the buyer have been automatically alerted.
                  </p>
                  <p class="text-xs font-mono text-red-500 bg-red-100 rounded px-2 py-1 mb-3">Blockchain hash mismatch detected on Land #{{ land.id }}</p>
                  <div class="bg-white border border-red-300 rounded-lg p-3 mb-3">
                    <p class="text-xs font-bold text-red-800 mb-1">📋 What to do:</p>
                    <ol class="text-xs text-red-700 space-y-1 list-decimal list-inside">
                      <li>Do NOT make any changes to the property</li>
                      <li>Contact the Ministry of Lands immediately</li>
                      <li>File an official tampering report</li>
                      <li>Preserve any evidence of the alteration</li>
                    </ol>
                  </div>
                  <button
                    @click="fileReport(land.id, land.location)"
                    :disabled="filedReports.has(land.id) || reportingLandId === land.id"
                    class="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors font-bold text-xs"
                    :class="filedReports.has(land.id) ? 'bg-slate-400 text-white cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white'"
                  >
                    <i v-if="reportingLandId === land.id" class="fa-solid fa-spinner fa-spin"></i>
                    <i v-else-if="filedReports.has(land.id)" class="fa-solid fa-circle-check"></i>
                    <i v-else class="fa-solid fa-file-circle-exclamation"></i>
                    {{ reportingLandId === land.id ? 'Submitting...' : filedReports.has(land.id) ? 'Report Filed ✓' : 'File a Tampering Report' }}
                  </button>
                </div>
              </div>

              <!-- Resolved Banner for Seller -->
              <div v-else-if="resolvedLands.has(land.id)" class="mt-4 rounded-xl overflow-hidden border-2 border-emerald-500">
                <div class="bg-emerald-600 px-4 py-2 flex items-center gap-2">
                  <i class="fa-solid fa-shield-check text-white text-base"></i>
                  <p class="text-white font-bold text-sm tracking-wide uppercase">✅ Tampering Resolved</p>
                </div>
                <div class="bg-emerald-50 p-4">
                  <p class="text-sm font-semibold text-emerald-800 mb-1">The Ministry of Lands has resolved this case.</p>
                  <div class="bg-white border border-emerald-300 rounded-lg p-3 mb-2">
                    <p class="text-xs font-bold text-emerald-800 mb-1">📝 Admin Resolution Note:</p>
                    <p class="text-xs text-emerald-700 leading-relaxed">{{ resolvedLands.get(land.id)?.note }}</p>
                  </div>
                  <p class="text-xs text-emerald-600 font-mono">
                    Resolved on: {{ resolvedLands.get(land.id)?.resolvedAt ? new Date(resolvedLands.get(land.id)!.resolvedAt).toLocaleString() : 'N/A' }}
                  </p>
                </div>
              </div>
              <div v-if="land.status === 'available'" class="flex gap-2 pt-4 border-t border-slate-200">
                <button 
                  @click="router.push(`/edit-land/${land.id}`)"
                  class="flex-1 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
                >
                  <i class="fa-solid fa-edit mr-1"></i> Edit
                </button>
                <button 
                  @click="deleteLand(land.id)"
                  class="flex-1 px-3 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors text-sm font-medium"
                >
                  <i class="fa-solid fa-trash mr-1"></i> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- BUYER DASHBOARD -->
    <div v-if="user.role === 'buyer'">
      <!-- Encryption Key Registration Banner -->
      <div v-if="!userPublicKey" class="mb-8 p-6 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
        <div class="flex items-center">
          <div class="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mr-4">
            <i class="fa-solid fa-shield-halved text-blue-600 text-xl"></i>
          </div>
          <div>
            <h3 class="text-lg font-bold text-blue-900">Secure Your Title Deeds</h3>
            <p class="text-blue-700 text-sm">To receive your official title deeds from the Ministry, you must first register your encryption public key. This ensures only you can access your documents.</p>
          </div>
        </div>
        <button 
          @click="provideEncryptionKey" 
          :disabled="certLoading"
          class="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50"
        >
          {{ certLoading ? 'Processing...' : 'Register Key Now' }}
        </button>
      </div>

      <!-- Stats Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">My Properties</p>
              <p class="text-3xl font-bold text-slate-900">{{ stats.myPurchases }}</p>
            </div>
            <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-home text-blue-600 text-xl"></i>
            </div>
          </div>
        </div>

        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">Total Investment</p>
              <p class="text-3xl font-bold text-purple-600">{{ stats.totalRevenue.toLocaleString() }}</p>
              <p class="text-xs text-slate-500">ZMW</p>
            </div>
            <div class="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-chart-line text-purple-600 text-xl"></i>
            </div>
          </div>
        </div>

        <div class="card-modern p-6">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-sm text-slate-600 mb-1">Portfolio Value</p>
              <p class="text-3xl font-bold text-emerald-600">{{ stats.totalRevenue.toLocaleString() }}</p>
              <p class="text-xs text-slate-500">ZMW</p>
            </div>
            <div class="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
              <i class="fa-solid fa-coins text-emerald-600 text-xl"></i>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="card-modern p-6 mb-8">
        <h2 class="text-xl font-bold text-slate-900 mb-4">
          <i class="fa-solid fa-bolt mr-2"></i>Quick Actions
        </h2>
        <div class="flex gap-4">
          <router-link to="/marketplace" class="btn-primary">
            <i class="fa-solid fa-shop mr-2"></i>Browse Marketplace
          </router-link>
        </div>
      </div>

      <!-- My Purchased Properties -->
      <div class="card-modern p-6">
        <h2 class="text-xl font-bold text-slate-900 mb-4">
          <i class="fa-solid fa-key mr-2"></i>My Purchased Properties
        </h2>
        <div v-if="lands.length === 0" class="text-center py-12">
          <i class="fa-solid fa-home text-slate-300 text-5xl mb-4"></i>
          <p class="text-slate-500 mb-4">You haven't purchased any properties yet.</p>
          <router-link to="/marketplace" class="btn-primary">
            <i class="fa-solid fa-shop mr-2"></i>Explore Marketplace
          </router-link>
        </div>
        <div v-else class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div
            v-for="land in lands"
            :key="land.id"
            :class="alteredLands.has(land.id) ? 'card-modern overflow-hidden border-2 border-red-500 shadow-red-200 shadow-lg' : 'card-modern overflow-hidden hover:shadow-lg transition-shadow'"
          >
            <!-- Property Image -->
            <div v-if="land.image_url" class="h-48 overflow-hidden">
              <img 
                :src="land.image_url" 
                :alt="land.location" 
                class="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div v-else class="h-48 bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
              <i class="fa-solid fa-image text-slate-400 text-5xl"></i>
            </div>

            <!-- Property Details -->
            <div class="p-6">
              <div class="mb-4">
                <h3 class="text-lg font-bold text-slate-900 mb-1">{{ land.location }}</h3>
                <p class="text-xs text-slate-500">Purchased Property</p>
              </div>
              <div class="space-y-2 mb-4">
                <p class="text-sm text-slate-600">
                  <i class="fa-solid fa-ruler-combined mr-2 text-slate-400"></i>{{ land.size }}
                </p>
                <p class="text-sm text-slate-600">
                  <i class="fa-solid fa-user mr-2 text-slate-400"></i>Seller: {{ land.seller_name }}
                </p>
                <p class="text-lg font-bold text-blue-600">
                  <i class="fa-solid fa-tag mr-2"></i>ZMW {{ parseFloat(land.price).toLocaleString() }}
                </p>
              </div>
              <div class="pt-4 border-t border-slate-200">
                <!-- Tamper Alert Banner for Buyer -->
                <div v-if="alteredLands.has(land.id)" class="mb-4 rounded-xl overflow-hidden border-2 border-red-500">
                  <div class="bg-red-600 px-4 py-2 flex items-center gap-2">
                    <i class="fa-solid fa-shield-exclamation text-white text-base animate-pulse"></i>
                    <p class="text-white font-bold text-sm tracking-wide uppercase">⚠️ Transaction Tampered!</p>
                  </div>
                  <div class="bg-red-50 p-4">
                    <p class="text-sm font-semibold text-red-800 mb-1">This land transaction has been illegally altered.</p>
                    <p class="text-xs text-red-700 mb-3 leading-relaxed">
                      The blockchain hash for this property no longer matches the off-chain records — indicating that someone has tampered with the data. Both you (the buyer) and the seller have been automatically alerted.
                    </p>
                    <p class="text-xs font-mono text-red-500 bg-red-100 rounded px-2 py-1 mb-3">Blockchain hash mismatch detected on Land #{{ land.id }}</p>
                    <div class="bg-white border border-red-300 rounded-lg p-3 mb-3">
                      <p class="text-xs font-bold text-red-800 mb-1">📋 What to do:</p>
                      <ol class="text-xs text-red-700 space-y-1 list-decimal list-inside">
                        <li>Do NOT make any further payments</li>
                        <li>Contact the Ministry of Lands immediately</li>
                        <li>File an official tampering report</li>
                        <li>Preserve any evidence of the alteration</li>
                      </ol>
                    </div>
                    <button
                      @click="fileReport(land.id, land.location)"
                      :disabled="filedReports.has(land.id) || reportingLandId === land.id"
                      class="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors font-bold text-xs"
                      :class="filedReports.has(land.id) ? 'bg-slate-400 text-white cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white'"
                    >
                      <i v-if="reportingLandId === land.id" class="fa-solid fa-spinner fa-spin"></i>
                      <i v-else-if="filedReports.has(land.id)" class="fa-solid fa-circle-check"></i>
                      <i v-else class="fa-solid fa-file-circle-exclamation"></i>
                      {{ reportingLandId === land.id ? 'Submitting...' : filedReports.has(land.id) ? 'Report Filed ✓' : 'File a Tampering Report' }}
                    </button>
                  </div>
                </div>

                <!-- Resolved Banner for Buyer -->
                <div v-else-if="resolvedLands.has(land.id)" class="mb-4 rounded-xl overflow-hidden border-2 border-emerald-500">
                  <div class="bg-emerald-600 px-4 py-2 flex items-center gap-2">
                    <i class="fa-solid fa-shield-check text-white text-base"></i>
                    <p class="text-white font-bold text-sm tracking-wide uppercase">✅ Tampering Resolved</p>
                  </div>
                  <div class="bg-emerald-50 p-4">
                    <p class="text-sm font-semibold text-emerald-800 mb-1">The Ministry of Lands has resolved this case.</p>
                    <div class="bg-white border border-emerald-300 rounded-lg p-3 mb-2">
                      <p class="text-xs font-bold text-emerald-800 mb-1">📝 Admin Resolution Note:</p>
                      <p class="text-xs text-emerald-700 leading-relaxed">{{ resolvedLands.get(land.id)?.note }}</p>
                    </div>
                    <p class="text-xs text-emerald-600 font-mono">
                      Resolved on: {{ resolvedLands.get(land.id)?.resolvedAt ? new Date(resolvedLands.get(land.id)!.resolvedAt).toLocaleString() : 'N/A' }}
                    </p>
                  </div>
                </div>
                <div class="flex flex-col gap-2 mb-3">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 self-start">
                    <i class="fa-solid fa-circle-check mr-1"></i> Owned
                  </span>
                  
                  <!-- Certification Status -->
                  <div v-if="certifications.find(c => c.land_id === land.id)" class="mt-1">
                    <div v-if="certifications.find(c => c.land_id === land.id)?.status === 'pending'" class="flex items-center text-xs text-yellow-700 bg-yellow-50 px-2.5 py-1 rounded-lg">
                      <i class="fa-solid fa-hourglass-half mr-2 animate-pulse"></i> Certification: Pending Ministry Approval
                    </div>
                    <div v-else-if="certifications.find(c => c.land_id === land.id)?.status === 'approved'" class="flex flex-col gap-2">
                      <div class="flex items-center text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                        <i class="fa-solid fa-certificate mr-2"></i> Certification: Title Deed Issued
                      </div>
                      <button 
                        @click="viewTitleDeed(certifications.find(c => c.land_id === land.id)!)"
                        :disabled="certLoading"
                        class="w-full px-3 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                      >
                        <i class="fa-solid fa-file-shield"></i>
                        {{ certLoading ? 'Decrypting...' : 'View & Download Title Deed' }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
