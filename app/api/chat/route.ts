import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { message, catalogData, rawData, platform } = await request.json()

    // Simple rule-based responses for common queries
    let responseMessage = ''
    let action = ''
    let processedData = null

    const lowerMessage = message.toLowerCase()

    // Check for catalog-related queries
    if (lowerMessage.includes('process') || lowerMessage.includes('fill') || lowerMessage.includes('complete')) {
      if (!catalogData || catalogData.length === 0) {
        responseMessage = 'Please upload your catalog template first.'
      } else if (!rawData || rawData.length === 0) {
        responseMessage = 'Please upload your raw product data first.'
      } else {
        // Process the catalog data
        processedData = await processCatalogWithAI(catalogData, rawData, platform)
        action = 'process_catalog'
        responseMessage = `I've successfully processed ${processedData.length} products for ${platform}. The catalog is ready for download!`
      }
    }
    // Task management queries
    else if (lowerMessage.includes('task') || lowerMessage.includes('todo') || lowerMessage.includes('schedule')) {
      responseMessage = `I can help you manage your daily tasks! Here are some things I can assist with:

1. Schedule product listing updates
2. Track inventory across platforms
3. Monitor pricing changes
4. Set reminders for catalog reviews
5. Generate performance reports

What specific task would you like me to help with?`
    }
    // Platform-specific queries
    else if (lowerMessage.includes('amazon') || lowerMessage.includes('flipkart') || lowerMessage.includes('meesho') || lowerMessage.includes('myntra')) {
      const platforms = {
        amazon: 'Amazon requires detailed product descriptions, high-quality images (min 1000px), and accurate categorization. Focus on keywords in titles and backend search terms.',
        flipkart: 'Flipkart values competitive pricing and detailed specifications. Ensure you have proper GST documentation and quality product images.',
        meesho: 'Meesho is great for bulk products. Keep pricing competitive, provide clear size charts, and maintain good inventory levels.',
        myntra: 'Myntra focuses on fashion. Emphasize style descriptions, provide multiple angle images, and include detailed size/fit information.'
      }

      const detectedPlatform = Object.keys(platforms).find(p => lowerMessage.includes(p))
      responseMessage = detectedPlatform ? platforms[detectedPlatform as keyof typeof platforms] : 'Please specify which platform you need help with.'
    }
    // Catalog status queries
    else if (lowerMessage.includes('status') || lowerMessage.includes('how many') || lowerMessage.includes('count')) {
      const catalogCount = catalogData?.length || 0
      const rawCount = rawData?.length || 0
      responseMessage = `Current status:
- Catalog template: ${catalogCount} rows loaded
- Raw data: ${rawCount} items loaded
- Selected platform: ${platform}

${catalogCount > 0 && rawCount > 0 ? 'Ready to process!' : 'Please upload both catalog template and raw data to proceed.'}`
    }
    // Help queries
    else if (lowerMessage.includes('help') || lowerMessage.includes('what can you do')) {
      responseMessage = `I'm JARVIS, your personal AI assistant. I can help you with:

📦 E-commerce Catalog Management:
- Process product data for Amazon, Flipkart, Meesho, and Myntra
- Fill catalog templates with your raw data
- Generate platform-specific listings
- Optimize product descriptions and titles

✅ Daily Task Management:
- Schedule listing updates
- Track inventory
- Monitor pricing
- Set reminders

🎤 Voice Commands:
- Control me with your voice
- Get spoken responses
- Hands-free operation

Just upload your catalog template and raw data to get started!`
    }
    // Greeting
    else if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey')) {
      responseMessage = `Hello! I'm JARVIS, ready to assist you. How can I help you today with your e-commerce catalog management or daily tasks?`
    }
    // Default response
    else {
      responseMessage = `I understand you said: "${message}". I'm here to help with catalog management and daily tasks. Could you please be more specific? For example:

- "Process my catalog for Amazon"
- "What are the requirements for Flipkart?"
- "Show me the current status"
- "Help me with my tasks"

Type "help" to see all my capabilities.`
    }

    return NextResponse.json({
      success: true,
      message: responseMessage,
      action,
      processedData
    })
  } catch (error) {
    console.error('Chat API error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process message' },
      { status: 500 }
    )
  }
}

async function processCatalogWithAI(catalogTemplate: any[], rawData: any[], platform: string) {
  // Platform-specific field mappings
  const platformMappings: { [key: string]: { [key: string]: string } } = {
    amazon: {
      title: 'Product Name',
      sku: 'SKU',
      price: 'Standard Price',
      quantity: 'Quantity',
      description: 'Product Description',
      brand: 'Brand Name',
      category: 'Product Type',
      image: 'Main Image URL'
    },
    flipkart: {
      title: 'Product Title',
      sku: 'SKU ID',
      price: 'Listing Price',
      quantity: 'Stock',
      description: 'Description',
      brand: 'Brand',
      category: 'Category',
      image: 'Primary Image'
    },
    meesho: {
      title: 'Product Name',
      sku: 'Product Code',
      price: 'Price',
      quantity: 'Available Stock',
      description: 'Product Details',
      brand: 'Brand Name',
      category: 'Product Category',
      image: 'Image URL'
    },
    myntra: {
      title: 'Style Name',
      sku: 'Style ID',
      price: 'MRP',
      quantity: 'Inventory',
      description: 'Product Description',
      brand: 'Brand',
      category: 'Article Type',
      image: 'Image Link'
    }
  }

  const mapping = platformMappings[platform] || platformMappings.amazon

  // Process raw data into catalog format
  const processedData = rawData.map((rawItem, index) => {
    const catalogItem: any = {}

    // Get catalog template headers
    const templateHeaders = Object.keys(catalogTemplate[0] || {})

    // Map raw data fields to catalog fields
    templateHeaders.forEach(header => {
      // Try to find matching field in raw data
      const rawKeys = Object.keys(rawItem)

      // Direct match
      if (rawItem[header]) {
        catalogItem[header] = rawItem[header]
      }
      // Try common field mappings
      else if (header.toLowerCase().includes('title') || header.toLowerCase().includes('name')) {
        catalogItem[header] = rawItem.title || rawItem.name || rawItem.product_name || `Product ${index + 1}`
      }
      else if (header.toLowerCase().includes('sku') || header.toLowerCase().includes('id')) {
        catalogItem[header] = rawItem.sku || rawItem.id || rawItem.product_id || `SKU-${1000 + index}`
      }
      else if (header.toLowerCase().includes('price')) {
        catalogItem[header] = rawItem.price || rawItem.cost || rawItem.mrp || '0'
      }
      else if (header.toLowerCase().includes('quantity') || header.toLowerCase().includes('stock')) {
        catalogItem[header] = rawItem.quantity || rawItem.stock || rawItem.inventory || '0'
      }
      else if (header.toLowerCase().includes('description') || header.toLowerCase().includes('detail')) {
        catalogItem[header] = rawItem.description || rawItem.details || rawItem.about || ''
      }
      else if (header.toLowerCase().includes('brand')) {
        catalogItem[header] = rawItem.brand || rawItem.manufacturer || ''
      }
      else if (header.toLowerCase().includes('category') || header.toLowerCase().includes('type')) {
        catalogItem[header] = rawItem.category || rawItem.type || rawItem.product_type || ''
      }
      else if (header.toLowerCase().includes('image') || header.toLowerCase().includes('photo')) {
        catalogItem[header] = rawItem.image || rawItem.image_url || rawItem.photo || ''
      }
      else {
        // Try to find a matching key in raw data
        const matchingKey = rawKeys.find(key =>
          key.toLowerCase().includes(header.toLowerCase()) ||
          header.toLowerCase().includes(key.toLowerCase())
        )
        catalogItem[header] = matchingKey ? rawItem[matchingKey] : ''
      }
    })

    return catalogItem
  })

  return processedData
}
