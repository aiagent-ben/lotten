"use client";

import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { MaterialSpecEditor } from '@/components/admin/MaterialSpecEditor';
import { ColorOptionEditor } from '@/components/admin/ColorOptionEditor';
import { ImageUploader } from '@/components/admin/ImageUploader';
import { ProductVariantEditor } from '@/components/admin/ProductVariantEditor';
import { CategoryTagPicker } from '@/components/admin/CategoryTagPicker';
import { LocaleTabsBar, type AdminEditLocale } from '@/components/admin/LocaleTabsBar';
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { formatPrice } from '@/lib/utils';
import type { MaterialSpec, ColorOption, LocaleTranslations, ProductTranslation } from '@/lib/types/database';

interface FormData {
  article_no: string;
  name: string;
  slug: string;
  collection_id: string;
  short_description: string;
  description: string;
  price_usd: string;
  cost_usd: string;
  moq: string;
  lead_time_weeks: string;
  width_mm: string;
  depth_mm: string;
  height_mm: string;
  weight_kg: string;
  volume_m3: string;
  pack_type: string;
  carton_length_mm: string;
  carton_width_mm: string;
  carton_height_mm: string;
  stock_available: string;
  stock_reserved: string;
  stock_incoming: string;
  low_stock_threshold: string;
  is_active: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  sort_order: string;
  categories: string[];
  materials: string;
  colors: string;
  variants: string;
  translations: LocaleTranslations<ProductTranslation>;
}

interface Collection {
  id: string;
  name: string;
  slug: string;
}

interface Brand {
  id: string;
  name: string;
  slug: string;
}

interface ProductData {
  id: string;
  article_no: string;
  collection_id: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  weight_kg: number | null;
  volume_m3: number | null;
  pack_type: string | null;
  carton_length_mm: number | null;
  carton_width_mm: number | null;
  carton_height_mm: number | null;
  materials: MaterialSpec[] | null;
  colors: ColorOption[] | null;
  price_usd: number;
  cost_usd: number | null;
  moq: number;
  lead_time_weeks: number;
  stock_available: number;
  stock_reserved: number;
  stock_incoming: number;
  low_stock_threshold: number;
  is_active: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  sort_order: number;
  categories: string[] | null;
  collections: { id: string; name: string; slug: string } | null;
  images: { id: string; url: string; alt_text: string | null; sort_order: number; is_primary: boolean }[];
  variants: { id: string; article_no: string; name: string; slug: string; price_usd: number; stock_available: number; variant_attributes: Record<string, string> }[];
  translations?: LocaleTranslations<ProductTranslation> | null;
}

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params?.id as string | undefined;

  const [activeLocale, setActiveLocale] = useState<AdminEditLocale>('en');
  const [formData, setFormData] = useState<FormData>({
    article_no: '',
    name: '',
    slug: '',
    collection_id: '',
    short_description: '',
    description: '',
    price_usd: '',
    cost_usd: '',
    moq: '1',
    lead_time_weeks: '8',
    width_mm: '',
    depth_mm: '',
    height_mm: '',
    weight_kg: '',
    volume_m3: '',
    pack_type: '1PC/CTN',
    carton_length_mm: '',
    carton_width_mm: '',
    carton_height_mm: '',
    stock_available: '0',
    stock_reserved: '0',
    stock_incoming: '0',
    low_stock_threshold: '5',
    is_active: true,
    is_new: false,
    is_bestseller: false,
    sort_order: '0',
    categories: [],
    materials: JSON.stringify([
      { part: '', material: '', finish: '', code: '' },
    ], null, 2),
    colors: JSON.stringify([
      { part: '', name: '', code: '', hex: '#FFFFFF' },
    ], null, 2),
    variants: '[]',
    translations: {},
  });

  const [collections, setCollections] = useState<{id: string; name: string; slug: string}[]>([]);
  const [brands, setBrands] = useState<{id: string; name: string; slug: string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!productId) return;
    async function fetchData() {
      try {
        const [productRes, collectionsRes, brandsRes] = await Promise.all([
          fetch(`/api/admin/products/${productId}`),
          fetch('/api/admin/collections'),
          fetch('/api/admin/brands'),
        ]);
        
        const [productData, collectionsData, brandsData] = await Promise.all([
          productRes.json(),
          collectionsRes.json(),
          brandsRes.json(),
        ]);
        
        if (productData.data) {
          const product = productData.data as ProductData;
          const initialVariants = product.variants || [];
          setFormData({
            article_no: product.article_no,
            name: product.name,
            slug: product.slug,
            collection_id: product.collection_id,
            short_description: product.short_description || '',
            description: product.description || '',
            price_usd: product.price_usd.toString(),
            cost_usd: product.cost_usd?.toString() || '',
            moq: product.moq.toString(),
            lead_time_weeks: product.lead_time_weeks.toString(),
            width_mm: product.width_mm?.toString() || '',
            depth_mm: product.depth_mm?.toString() || '',
            height_mm: product.height_mm?.toString() || '',
            weight_kg: product.weight_kg?.toString() || '',
            volume_m3: product.volume_m3?.toString() || '',
            pack_type: product.pack_type || '1PC/CTN',
            carton_length_mm: product.carton_length_mm?.toString() || '',
            carton_width_mm: product.carton_width_mm?.toString() || '',
            carton_height_mm: product.carton_height_mm?.toString() || '',
            stock_available: product.stock_available.toString(),
            stock_reserved: product.stock_reserved.toString(),
            stock_incoming: product.stock_incoming.toString(),
            low_stock_threshold: product.low_stock_threshold.toString(),
            is_active: product.is_active,
            is_new: product.is_new,
            is_bestseller: product.is_bestseller,
            sort_order: product.sort_order.toString(),
            categories: product.categories || [],
            materials: JSON.stringify(product.materials || [], null, 2),
            colors: JSON.stringify(product.colors || [], null, 2),
            variants: JSON.stringify(initialVariants, null, 2),
            translations: product.translations && typeof product.translations === 'object' ? product.translations : {},
          });
        }
        
        setCollections(collectionsData.data || []);
        setBrands(brandsData.data || []);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchData();
  }, [productId]);

  const activeTranslation: Partial<ProductTranslation> =
    activeLocale === 'en' ? {} : formData.translations?.[activeLocale] || {};

  const updateTranslationField = <K extends keyof ProductTranslation>(
    field: K,
    value: ProductTranslation[K]
  ) => {
    if (activeLocale === 'en') return;
    setFormData((prev) => ({
      ...prev,
      translations: {
        ...prev.translations,
        [activeLocale]: {
          ...(prev.translations?.[activeLocale] || {}),
          [field]: value,
        },
      },
    }));
  };

  const handleLocalizedTextChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    if (activeLocale === 'en') {
      setFormData((prev) => ({ ...prev, [name]: value }));
    } else {
      updateTranslationField(name as keyof ProductTranslation, value as never);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      const response = await fetch(`/api/admin/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update product');
      }
      
      router.push('/admin/products');
    } catch (error) {
      console.error('Failed to update product:', error);
      alert('Failed to update product');
    } finally {
      setSaving(false);
    }
  };

  if (!productId || loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="heading-2 text-gray-900">Edit Product</h1>
            <p className="body text-gray-600 mt-1">Loading product data...</p>
          </div>
        </div>
        <div className="card">
          <div className="card-content flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
            <span className="ml-3 text-gray-600">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="heading-2 text-gray-900">Edit Product</h1>
          <p className="body text-gray-600 mt-1">Update product details</p>
        </div>
      </div>

      <form className="card" action="#" method="POST" onSubmit={handleSubmit}>
        <div className="card-content space-y-8">
          <LocaleTabsBar
            activeLocale={activeLocale}
            onChange={setActiveLocale}
            hasTranslation={(loc) => {
              const tr = formData.translations?.[loc];
              return Boolean(tr && (tr.name || tr.short_description || tr.description));
            }}
          />
          
          {/* Basic Information */}
          <fieldset className="space-y-6">
            <legend className="form-section-title">Basic Information</legend>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="article_no" className="label">Article Number *</label>
                <input
                  type="text"
                  id="article_no"
                  name="article_no"
                  value={formData.article_no}
                  onChange={handleChange}
                  placeholder="e.g., 335048"
                  className="input mt-1"
                  required
                />
                <p className="caption text-gray-500 mt-1">Unique article/SKU number from supplier</p>
              </div>
              
              <div>
                <label htmlFor="name" className="label">
                  Product Name {activeLocale === 'en' ? '*' : `(${activeLocale.toUpperCase()})`}
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={activeLocale === 'en' ? formData.name : (activeTranslation.name ?? '')}
                  onChange={handleLocalizedTextChange}
                  placeholder={activeLocale === 'en' ? 'e.g., BREDA 1.5M TV CABINET 109/167' : formData.name || 'Translated product name'}
                  className="input mt-1"
                  required={activeLocale === 'en'}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="slug" className="label">Slug *</label>
                <input
                  type="text"
                  id="slug"
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  placeholder="auto-generated from name"
                  className="input mt-1"
                  required
                />
                <p className="caption text-gray-500 mt-1">URL-friendly identifier (auto-generated if empty)</p>
              </div>
              
              <div>
                <label htmlFor="collection_id" className="label">Collection *</label>
                <select id="collection_id" name="collection_id" value={formData.collection_id} onChange={handleChange} className="input mt-1" required>
                  <option value="">Select a collection</option>
                  {collections?.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-1">
              <CategoryTagPicker
                categories={formData.categories}
                onChange={(categories) => setFormData(prev => ({ ...prev, categories }))}
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label htmlFor="short_description" className="label">
                  Short Description {activeLocale !== 'en' && `(${activeLocale.toUpperCase()})`}
                </label>
                <textarea
                  id="short_description"
                  name="short_description"
                  value={activeLocale === 'en' ? formData.short_description : (activeTranslation.short_description ?? '')}
                  onChange={handleLocalizedTextChange}
                  rows={2}
                  placeholder={activeLocale === 'en' ? 'Brief description for product cards and listings (recommended ≤ 260 chars)' : formData.short_description || 'Translated short description'}
                  className="input mt-1"
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="description" className="label">
                Full Description {activeLocale !== 'en' && `(${activeLocale.toUpperCase()})`}
              </label>
              <RichTextEditor
                key={activeLocale}
                value={activeLocale === 'en' ? formData.description : (activeTranslation.description ?? '')}
                onChange={(value) => {
                  if (activeLocale === 'en') {
                    setFormData(prev => ({ ...prev, description: value }));
                  } else {
                    updateTranslationField('description', value);
                  }
                }}
                placeholder="Rich text description with formatting..."
                readOnly={false}
              />
            </div>
          </fieldset>
          
          {/* Pricing */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Pricing</legend>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label htmlFor="price_usd" className="label">Sale Price (MYR) *</label>
                <input
                  type="number"
                  id="price_usd"
                  name="price_usd"
                  value={formData.price_usd}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="899.00"
                  className="input mt-1"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="cost_usd" className="label">Cost Price (MYR)</label>
                <input
                  type="number"
                  id="cost_usd"
                  name="cost_usd"
                  value={formData.cost_usd}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="450.00"
                  className="input mt-1"
                />
                <p className="caption text-gray-500 mt-1">Internal use only</p>
              </div>
              
              <div>
                <label htmlFor="moq" className="label">MOQ</label>
                <input
                  type="number"
                  id="moq"
                  name="moq"
                  value={formData.moq}
                  onChange={handleChange}
                  min="1"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="lead_time_weeks" className="label">Lead Time (weeks)</label>
                <input
                  type="number"
                  id="lead_time_weeks"
                  name="lead_time_weeks"
                  value={formData.lead_time_weeks}
                  onChange={handleChange}
                  min="0"
                  className="input mt-1"
                />
              </div>
            </div>
          </fieldset>
          
          {/* Dimensions */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Dimensions & Weight</legend>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="width_mm" className="label">Width (mm)</label>
                <input
                  type="number"
                  id="width_mm"
                  name="width_mm"
                  value={formData.width_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="1500"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="depth_mm" className="label">Depth (mm)</label>
                <input
                  type="number"
                  id="depth_mm"
                  name="depth_mm"
                  value={formData.depth_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="450"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="height_mm" className="label">Height (mm)</label>
                <input
                  type="number"
                  id="height_mm"
                  name="height_mm"
                  value={formData.height_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="500"
                  className="input mt-1"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="weight_kg" className="label">Weight (kg)</label>
                <input
                  type="number"
                  id="weight_kg"
                  name="weight_kg"
                  value={formData.weight_kg}
                  onChange={handleChange}
                  step="0.01"
                  min="0"
                  placeholder="33.30"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="volume_m3" className="label">Volume (m³)</label>
                <input
                  type="number"
                  id="volume_m3"
                  name="volume_m3"
                  value={formData.volume_m3}
                  onChange={handleChange}
                  step="0.0001"
                  min="0"
                  placeholder="0.3324"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="pack_type" className="label">
                  Pack Type {activeLocale !== 'en' && `(${activeLocale.toUpperCase()})`}
                </label>
                <input
                  type="text"
                  id="pack_type"
                  name="pack_type"
                  value={activeLocale === 'en' ? formData.pack_type : (activeTranslation.pack_type ?? '')}
                  onChange={handleLocalizedTextChange}
                  placeholder={activeLocale === 'en' ? '1PC/CTN' : formData.pack_type || 'Translated pack type'}
                  className="input mt-1"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label htmlFor="carton_length_mm" className="label">Carton Length (mm)</label>
                <input
                  type="number"
                  id="carton_length_mm"
                  name="carton_length_mm"
                  value={formData.carton_length_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="1550"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="carton_width_mm" className="label">Carton Width (mm)</label>
                <input
                  type="number"
                  id="carton_width_mm"
                  name="carton_width_mm"
                  value={formData.carton_width_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="514"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="carton_height_mm" className="label">Carton Height (mm)</label>
                <input
                  type="number"
                  id="carton_height_mm"
                  name="carton_height_mm"
                  value={formData.carton_height_mm}
                  onChange={handleChange}
                  min="0"
                  placeholder="432"
                  className="input mt-1"
                />
              </div>
            </div>
          </fieldset>
          
          {/* Inventory */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Inventory</legend>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label htmlFor="stock_available" className="label">Available Stock</label>
                <input
                  type="number"
                  id="stock_available"
                  name="stock_available"
                  value={formData.stock_available}
                  onChange={handleChange}
                  min="0"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="stock_reserved" className="label">Reserved</label>
                <input
                  type="number"
                  id="stock_reserved"
                  name="stock_reserved"
                  value={formData.stock_reserved}
                  onChange={handleChange}
                  min="0"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="stock_incoming" className="label">Incoming</label>
                <input
                  type="number"
                  id="stock_incoming"
                  name="stock_incoming"
                  value={formData.stock_incoming}
                  onChange={handleChange}
                  min="0"
                  className="input mt-1"
                />
              </div>
              
              <div>
                <label htmlFor="low_stock_threshold" className="label">Low Stock Threshold</label>
                <input
                  type="number"
                  id="low_stock_threshold"
                  name="low_stock_threshold"
                  value={formData.low_stock_threshold}
                  onChange={handleChange}
                  min="1"
                  className="input mt-1"
                />
              </div>
            </div>
          </fieldset>
          
          {/* Status */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Status & Display</legend>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <label htmlFor="is_active" className="label mb-0">Active</label>
              </div>
              
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_new"
                  name="is_new"
                  checked={formData.is_new}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <label htmlFor="is_new" className="label mb-0">New Arrival</label>
              </div>
              
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_bestseller"
                  name="is_bestseller"
                  checked={formData.is_bestseller}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <label htmlFor="is_bestseller" className="label mb-0">Bestseller</label>
              </div>
              
              <div>
                <label htmlFor="sort_order" className="label">Sort Order</label>
                <input
                  type="number"
                  id="sort_order"
                  name="sort_order"
                  value={formData.sort_order}
                  onChange={handleChange}
                  min="0"
                  className="input mt-1"
                />
              </div>
            </div>
          </fieldset>
          
          {/* Materials & Colors */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Materials & Colors</legend>
            
            <div className="space-y-6">
              <MaterialSpecEditor
                value={JSON.parse(formData.materials || '[]')}
                onChange={(value) => setFormData(prev => ({ ...prev, materials: JSON.stringify(value, null, 2) }))}
                label="Materials & Finishes"
              />
              
              <ColorOptionEditor
                value={JSON.parse(formData.colors || '[]')}
                onChange={(value) => setFormData(prev => ({ ...prev, colors: JSON.stringify(value, null, 2) }))}
                label="Color Options"
              />
            </div>
          </fieldset>
          
          {/* Variants */}
          <fieldset className="space-y-6 border-t border-gray-100 pt-6">
            <legend className="form-section-title">Product Variants</legend>
            <ProductVariantEditor
              value={JSON.parse(formData.variants || '[]')}
              onChange={(variants) => setFormData(prev => ({ ...prev, variants: JSON.stringify(variants, null, 2) }))}
            />
          </fieldset>
          
          {/* Actions */}
          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row gap-4 justify-end">
            <a href="/admin/products" className="btn-secondary">Cancel</a>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}