<script setup lang="ts">
import { ref } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';
import { web3Service } from '../services/Web3Service';

const form = ref({
  location: '',
  price: '',
  size: '',
  description: '',
  image_url: ''
});
const user = JSON.parse(localStorage.getItem('user') || '{}');
const router = useRouter();
const loading = ref(false);
const imagePreview = ref('');
const exchangeRate = ref(0); // ZMW per ETH
const priceInEth = ref('0');
const fileInput = ref<HTMLInputElement | null>(null);
const docInput = ref<HTMLInputElement | null>(null);

const documentFiles = ref<File[]>([]);

const handleDocumentInput = (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (target.files) {
        const newFiles = Array.from(target.files);
        
        if (documentFiles.value.length + newFiles.length > 5) {
            alert('You can only upload a maximum of 5 documents.');
            // Only take what fits
            const remainingSlots = 5 - documentFiles.value.length;
            if (remainingSlots > 0) {
                documentFiles.value.push(...newFiles.slice(0, remainingSlots));
            }
        } else {
            documentFiles.value.push(...newFiles);
        }
        
        // Reset input so same file can be selected again if removed
        target.value = '';
    }
};

const removeDocument = (index: number) => {
    documentFiles.value.splice(index, 1);
};

// Fetch ZMW/ETH exchange rate
// For now using a mock conversion (1 ETH = 100000 ZMW as example)
// In production, you should fetch from a real API like CoinGecko or similar
const fetchExchangeRate = async () => {
  try {
    // MOCK: 1 ETH = 100,000 ZMW (adjust this based on real rates)
    // In production: fetch from API
    exchangeRate.value = 100000; // ZMW per ETH
  } catch (error) {
    console.error("Failed to fetch exchange rate:", error);
    exchangeRate.value = 100000; // fallback
  }
};

// Convert ZMW to ETH
const convertToEth = () => {
  if (form.value.price && exchangeRate.value > 0) {
    const zmwPrice = parseFloat(form.value.price);
    const ethPrice = zmwPrice / exchangeRate.value;
    priceInEth.value = ethPrice.toFixed(6);
  } else {
    priceInEth.value = '0';
  }
};

// Watch for price changes to auto-convert
import { watch } from 'vue';
watch(() => form.value.price, convertToEth);

// Fetch exchange rate on mount and check wallet
import { onMounted } from 'vue';
onMounted(async () => {
  await fetchExchangeRate();
  try {
    // Proactively connect/check wallet
    await web3Service.connectWallet();
    console.log("Wallet connected on mount");
  } catch (err) {
    console.warn("Wallet not connected on mount, will connect during transaction.");
  }
});

const handleImageInput = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    const file = target.files[0];
    
    // Validate file type
    if (!file.type.match('image.*')) {
      alert('Please select an image file');
      return;
    }

    // Upload to server
    const formData = new FormData();
    formData.append('image', file);
    
    // const uploadLoading = ref(true); // Removed unused variable
    
    try {
      // Show preview immediately using FileReader for better UX
      const reader = new FileReader();
      reader.onload = (e) => {
        imagePreview.value = e.target?.result as string;
      };
      reader.readAsDataURL(file);

      // Actual upload
      const response = await axios.post('http://localhost:3000/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      form.value.image_url = response.data.imageUrl;
      console.log('Image uploaded:', form.value.image_url);
      
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Failed to upload image. Please try again.');
      imagePreview.value = ''; // Clear preview on failure
    }
  }
};

const addLand = async () => {
  if (!form.value.location || !form.value.price || !form.value.size) {
    alert('Please fill in all required fields.');
    return;
  }

  loading.value = true;
  try {
    // 1. Connect/Check Wallet First
    console.log("Checking wallet connection...");
    await web3Service.connectWallet();
    
    // 2. Register on Blockchain
    const area = parseInt(form.value.size.replace(/[^0-9]/g, '')) || 0; 
    
    console.log("Registering on Blockchain...");
    // Use ETH price for blockchain
    const priceString = priceInEth.value;
    
    if (parseFloat(priceString) <= 0) {
      throw new Error("Calculated ETH price must be greater than 0.");
    }

    const receipt = await web3Service.registerLand(form.value.location, area, priceString);
    console.log("Blockchain Transaction Receipt:", receipt);

    // 3. Compute SHA-256 hash of the image URL as the document fingerprint
    let documentHash = null;
    if (form.value.image_url) {
      const encoder = new TextEncoder();
      const data = encoder.encode(form.value.image_url);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      documentHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      console.log('SHA-256 Document Hash (fingerprint):', documentHash);
    }

    // 4. Save to Backend with File Upload
    const formData = new FormData();
    formData.append('location', form.value.location);
    formData.append('price', form.value.price);
    formData.append('price_eth', priceInEth.value); // as string
    formData.append('size', form.value.size);
    formData.append('description', form.value.description);
    formData.append('image_url', form.value.image_url);
    formData.append('seller_id', user.id);
    formData.append('tx_hash', receipt.hash);
    if (documentHash) {
      formData.append('document_hash', documentHash);
    }
    
    // Append all documents
    documentFiles.value.forEach((file) => {
      formData.append(`documents`, file);
    });

    await axios.post('http://localhost:3000/api/lands', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    alert('Property submitted for admin approval! Transaction confirmed on blockchain.');
    router.push('/dashboard');
  } catch (error: any) {
    console.error("AddLand Error:", error);
    let errorMsg = error.message || error;
    
    if (error.message?.includes('user rejected')) {
      errorMsg = "Transaction was rejected in MetaMask.";
    } else if (error.message?.includes('insufficient funds')) {
      errorMsg = "Insufficient ETH in your wallet to pay for gas.";
    }
    
    alert('Failed to add property: ' + errorMsg);
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="max-w-3xl mx-auto px-6 py-8">
    <div class="card-modern p-8">
      <div class="mb-6">
        <h2 class="text-2xl font-bold text-slate-900 mb-2">
          <i class="fa-solid fa-plus-circle mr-2 text-blue-600"></i>
          List New Property
        </h2>
        <p class="text-slate-600">Fill in the details to list your property on the marketplace</p>
      </div>

      <form @submit.prevent="addLand" class="space-y-6">
        <!-- Location -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-location-dot mr-2 text-slate-500"></i>Location
          </label>
          <input 
            v-model="form.location" 
            type="text" 
            class="input-modern" 
            placeholder="e.g., Plot 123, Ndola Central"
            required 
          />
        </div>

        <!-- Size -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-ruler-combined mr-2 text-slate-500"></i>Size
          </label>
          <input 
            v-model="form.size" 
            type="text" 
            class="input-modern" 
            placeholder="e.g., 50x50m"
            required 
          />
        </div>

        <!-- Price -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-tag mr-2 text-slate-500"></i>Price (ZMW)
          </label>
          <input 
            v-model="form.price" 
            type="number" 
            class="input-modern" 
            placeholder="e.g., 150000"
            required 
          />
          <p v-if="priceInEth !== '0'" class="text-sm text-blue-600 mt-2">
            <i class="fa-brands fa-ethereum mr-1"></i>
            ≈ {{ priceInEth }} ETH (at 1 ETH = {{ exchangeRate.toLocaleString() }} ZMW)
          </p>
        </div>

        <!-- Description -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-align-left mr-2 text-slate-500"></i>Description
          </label>
          <textarea 
            v-model="form.description" 
            class="input-modern min-h-[120px] resize-none" 
            placeholder="Describe the property, its features, nearby amenities, etc."
            required
          ></textarea>
        </div>

        <!-- Image Upload -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-image mr-2 text-slate-500"></i>Property Image
          </label>
          <div class="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-lg hover:border-blue-400 transition-colors cursor-pointer relative"
            @click="fileInput?.click()"
          >
            <div class="space-y-1 text-center">
              <i class="fa-solid fa-cloud-arrow-up text-slate-400 text-3xl mb-3"></i>
              <div class="flex text-sm text-slate-600 justify-center">
                <span class="relative cursor-pointer rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none">
                  <span>Upload Image</span>
                </span>
              </div>
              <p class="text-xs text-slate-500">
                PNG, JPG, GIF up to 5MB
              </p>
            </div>
            <input 
              ref="fileInput"
              type="file" 
              class="hidden" 
              accept="image/*"
              @change="handleImageInput"
              @click.stop
            />
          </div>
        </div>

        <!-- Image Preview -->
        <div v-if="imagePreview" class="border-2 border-dashed border-slate-300 rounded-lg p-4">
          <p class="text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-eye mr-2"></i>Image Preview
          </p>
          <img 
            :src="imagePreview" 
            alt="Property preview" 
            class="w-full h-64 object-cover rounded-lg"
            @error="imagePreview = ''"
          />
        </div>

        <!-- Document Upload (Title Deed) -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-file-contract mr-2 text-slate-500"></i>Required Documents
          </label>
          <div 
            class="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-lg hover:border-blue-400 transition-colors cursor-pointer relative"
            @click="docInput?.click()"
          >
            <div class="space-y-1 text-center">
              <i class="fa-solid fa-file-arrow-up text-slate-400 text-3xl mb-3"></i>
              <div class="flex text-sm text-slate-600 justify-center">
                <span class="relative cursor-pointer rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none">
                  <span>Upload Documents</span>
                </span>
                <p class="pl-1">click to select</p>
              </div>
              <p class="text-xs text-slate-500">
                Upload documents (PDF or image)
              </p>
            </div>
            <input 
              ref="docInput"
              type="file" 
              class="hidden" 
              accept=".pdf,.doc,.docx,.jpg,.png"
              multiple
              @change="handleDocumentInput"
              @click.stop
            />
          </div>

          <!-- Selected Documents List -->
          <div v-if="documentFiles.length > 0" class="mt-4 space-y-2">
            <p class="text-sm font-semibold text-slate-700">Selected Documents ({{ documentFiles.length }}/5):</p>
            <div v-for="(file, index) in documentFiles" :key="index" class="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200">
              <div class="flex items-center overflow-hidden">
                <i class="fa-solid fa-file text-blue-500 mr-2"></i>
                <span class="text-sm text-slate-700 truncate">{{ file.name }}</span>
                <span class="text-xs text-slate-400 ml-2">({{ (file.size / 1024).toFixed(1) }} KB)</span>
              </div>
              <button 
                type="button" 
                @click="removeDocument(index)" 
                class="text-red-500 hover:text-red-700 p-1"
                title="Remove document"
              >
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Submit Button -->
        <div class="flex gap-4 pt-4">
          <button 
            type="submit" 
            class="btn-primary flex-1"
            :disabled="loading"
          >
            <i class="fa-solid fa-check mr-2"></i>
            {{ loading ? 'Listing Property...' : 'List Property' }}
          </button>
          <button 
            type="button" 
            @click="router.push('/dashboard')" 
            class="btn-secondary"
          >
            <i class="fa-solid fa-times mr-2"></i>Cancel
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
