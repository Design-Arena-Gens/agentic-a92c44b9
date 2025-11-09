import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { catalogTemplate, rawData, platform } = await request.json()

    if (!catalogTemplate || !rawData) {
      return NextResponse.json(
        { success: false, error: 'Missing catalog template or raw data' },
        { status: 400 }
      )
    }

    const processedData = processCatalogData(catalogTemplate, rawData, platform)

    return NextResponse.json({
      success: true,
      processedData,
      message: `Successfully processed ${processedData.length} products for ${platform}`
    })
  } catch (error) {
    console.error('Process catalog error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process catalog' },
      { status: 500 }
    )
  }
}

function processCatalogData(catalogTemplate: any[], rawData: any[], platform: string) {
  // Get template headers
  const templateHeaders = Object.keys(catalogTemplate[0] || {})

  // Process each raw data item
  const processedData = rawData.map((rawItem, index) => {
    const catalogItem: any = {}

    templateHeaders.forEach(header => {
      const rawKeys = Object.keys(rawItem)
      const headerLower = header.toLowerCase()

      // Smart field mapping logic
      if (rawItem[header]) {
        // Direct match
        catalogItem[header] = rawItem[header]
      }
      // Product Name/Title
      else if (headerLower.includes('product') && headerLower.includes('name') ||
               headerLower.includes('title') ||
               headerLower === 'name') {
        catalogItem[header] = rawItem.product_name || rawItem.title || rawItem.name ||
                              rawItem.item_name || rawItem.product || `Product ${index + 1}`
      }
      // SKU/ID
      else if (headerLower.includes('sku') ||
               headerLower === 'id' ||
               headerLower.includes('product') && headerLower.includes('id') ||
               headerLower.includes('item') && headerLower.includes('id') ||
               headerLower.includes('code')) {
        catalogItem[header] = rawItem.sku || rawItem.product_id || rawItem.item_id ||
                              rawItem.id || rawItem.code || rawItem.product_code ||
                              `${platform.toUpperCase()}-${String(index + 1).padStart(5, '0')}`
      }
      // Price
      else if (headerLower.includes('price') ||
               headerLower.includes('cost') ||
               headerLower === 'mrp' ||
               headerLower.includes('amount')) {
        const priceValue = rawItem.price || rawItem.selling_price || rawItem.cost ||
                          rawItem.mrp || rawItem.rate || rawItem.amount || '0'
        catalogItem[header] = typeof priceValue === 'number' ? priceValue.toString() : priceValue
      }
      // Quantity/Stock
      else if (headerLower.includes('quantity') ||
               headerLower.includes('stock') ||
               headerLower.includes('inventory') ||
               headerLower === 'qty') {
        catalogItem[header] = rawItem.quantity || rawItem.stock || rawItem.qty ||
                              rawItem.inventory || rawItem.available || '10'
      }
      // Description
      else if (headerLower.includes('description') ||
               headerLower.includes('detail') ||
               headerLower.includes('about') ||
               headerLower.includes('info')) {
        catalogItem[header] = rawItem.description || rawItem.details || rawItem.product_description ||
                              rawItem.about || rawItem.information || rawItem.product_details || ''
      }
      // Brand
      else if (headerLower.includes('brand') ||
               headerLower.includes('manufacturer') ||
               headerLower.includes('company')) {
        catalogItem[header] = rawItem.brand || rawItem.brand_name || rawItem.manufacturer ||
                              rawItem.company || ''
      }
      // Category
      else if (headerLower.includes('category') ||
               headerLower.includes('type') ||
               headerLower.includes('class') ||
               headerLower.includes('department')) {
        catalogItem[header] = rawItem.category || rawItem.product_category || rawItem.type ||
                              rawItem.product_type || rawItem.class || ''
      }
      // Image
      else if (headerLower.includes('image') ||
               headerLower.includes('photo') ||
               headerLower.includes('picture') ||
               headerLower.includes('img')) {
        catalogItem[header] = rawItem.image || rawItem.image_url || rawItem.photo ||
                              rawItem.picture || rawItem.img || rawItem.image_link || ''
      }
      // Weight
      else if (headerLower.includes('weight')) {
        catalogItem[header] = rawItem.weight || rawItem.product_weight || ''
      }
      // Dimensions
      else if (headerLower.includes('dimension') ||
               headerLower.includes('size') && !headerLower.includes('file')) {
        catalogItem[header] = rawItem.dimensions || rawItem.size || rawItem.dimension || ''
      }
      // Color
      else if (headerLower.includes('color') || headerLower.includes('colour')) {
        catalogItem[header] = rawItem.color || rawItem.colour || ''
      }
      // Shipping
      else if (headerLower.includes('shipping') || headerLower.includes('delivery')) {
        catalogItem[header] = rawItem.shipping || rawItem.delivery || 'Standard'
      }
      // Status
      else if (headerLower.includes('status') || headerLower.includes('active')) {
        catalogItem[header] = rawItem.status || rawItem.active || 'Active'
      }
      // Tax/GST
      else if (headerLower.includes('tax') || headerLower.includes('gst')) {
        catalogItem[header] = rawItem.tax || rawItem.gst || rawItem.tax_rate || ''
      }
      // Generic matching - try to find similar field names
      else {
        const matchingKey = rawKeys.find(key => {
          const keyLower = key.toLowerCase()
          return keyLower.includes(headerLower) || headerLower.includes(keyLower)
        })

        if (matchingKey) {
          catalogItem[header] = rawItem[matchingKey]
        } else {
          // Leave empty if no match found
          catalogItem[header] = ''
        }
      }
    })

    // Platform-specific enhancements
    if (platform === 'amazon') {
      // Amazon prefers detailed titles with brand
      if (catalogItem['Product Name'] && catalogItem['Brand Name']) {
        catalogItem['Product Name'] = `${catalogItem['Brand Name']} ${catalogItem['Product Name']}`
      }
    } else if (platform === 'myntra') {
      // Myntra requires style emphasis for fashion
      if (catalogItem['Product Description']) {
        catalogItem['Product Description'] = `Stylish ${catalogItem['Product Description']}`
      }
    }

    return catalogItem
  })

  return processedData
}
