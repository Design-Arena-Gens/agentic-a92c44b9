'use client'

import { useState, useRef, useEffect } from 'react'
import { Mic, MicOff, Upload, Download, Activity, ShoppingBag, Package, Settings } from 'lucide-react'
import Papa from 'papaparse'

interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface CatalogData {
  [key: string]: string | number
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I am JARVIS, your personal AI assistant. I can help you with daily tasks and manage your e-commerce catalog for Amazon, Flipkart, Meesho, and Myntra. How may I assist you today?',
      timestamp: new Date()
    }
  ])
  const [input, setInput] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [catalogData, setCatalogData] = useState<CatalogData[]>([])
  const [rawData, setRawData] = useState<any[]>([])
  const [selectedPlatform, setSelectedPlatform] = useState<string>('amazon')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition()
        recognitionRef.current.continuous = true
        recognitionRef.current.interimResults = true

        recognitionRef.current.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0])
            .map((result) => result.transcript)
            .join('')

          setInput(transcript)
        }

        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error', event.error)
          setIsListening(false)
        }
      }
    }
  }, [])

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.')
      return
    }

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      recognitionRef.current.start()
      setIsListening(true)
    }
  }

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 1
      utterance.pitch = 1
      utterance.volume = 1
      window.speechSynthesis.speak(utterance)
    }
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>, type: 'catalog' | 'raw') => {
    const file = event.target.files?.[0]
    if (!file) return

    Papa.parse(file, {
      header: true,
      complete: (results) => {
        if (type === 'catalog') {
          setCatalogData(results.data as CatalogData[])
          addMessage('assistant', `Catalog template uploaded successfully! Found ${results.data.length} rows. I'm ready to fill it with your raw data.`)
        } else {
          setRawData(results.data)
          addMessage('assistant', `Raw data uploaded successfully! Found ${results.data.length} entries. I can now process this data into your catalog format.`)
        }
      },
      error: (error) => {
        addMessage('assistant', `Error uploading file: ${error.message}`)
      }
    })
  }

  const processCatalogData = async () => {
    if (catalogData.length === 0) {
      addMessage('assistant', 'Please upload a catalog template first.')
      return
    }
    if (rawData.length === 0) {
      addMessage('assistant', 'Please upload your raw product data first.')
      return
    }

    setIsProcessing(true)
    addMessage('user', `Process raw data into ${selectedPlatform} catalog format`)

    try {
      const response = await fetch('/api/process-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          catalogTemplate: catalogData,
          rawData: rawData,
          platform: selectedPlatform
        })
      })

      const result = await response.json()

      if (result.success) {
        setCatalogData(result.processedData)
        addMessage('assistant', `Successfully processed ${result.processedData.length} products for ${selectedPlatform}. You can now download the completed catalog.`)
        speak(`Catalog processing complete. ${result.processedData.length} products are ready for ${selectedPlatform}.`)
      } else {
        addMessage('assistant', `Error processing catalog: ${result.error}`)
      }
    } catch (error) {
      addMessage('assistant', 'Error processing catalog. Please make sure your API is configured correctly.')
    } finally {
      setIsProcessing(false)
    }
  }

  const downloadCatalog = () => {
    if (catalogData.length === 0) {
      addMessage('assistant', 'No catalog data to download. Please process data first.')
      return
    }

    const csv = Papa.unparse(catalogData)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `${selectedPlatform}_catalog_${Date.now()}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    addMessage('assistant', `Catalog downloaded successfully for ${selectedPlatform}!`)
  }

  const addMessage = (role: 'user' | 'assistant', content: string) => {
    setMessages(prev => [...prev, { role, content, timestamp: new Date() }])
  }

  const handleSendMessage = async () => {
    if (!input.trim()) return

    const userMessage = input.trim()
    addMessage('user', userMessage)
    setInput('')
    setIsProcessing(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, catalogData, rawData, platform: selectedPlatform })
      })

      const result = await response.json()

      if (result.success) {
        addMessage('assistant', result.message)
        speak(result.message)

        if (result.action === 'process_catalog' && result.processedData) {
          setCatalogData(result.processedData)
        }
      } else {
        addMessage('assistant', 'I apologize, but I encountered an error processing your request. Please try again.')
      }
    } catch (error) {
      addMessage('assistant', 'I am currently operating in offline mode. Please configure the API to enable full functionality.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 text-white">
      {/* Header */}
      <header className="border-b border-blue-500/30 bg-black/30 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Activity className="w-10 h-10 text-blue-400 animate-pulse-slow" />
                <div className="absolute inset-0 bg-blue-400/20 rounded-full blur-xl"></div>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
                  JARVIS
                </h1>
                <p className="text-xs text-gray-400">Personal AI Assistant</p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="px-3 py-2 bg-gray-800 border border-blue-500/30 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="amazon">Amazon</option>
                <option value="flipkart">Flipkart</option>
                <option value="meesho">Meesho</option>
                <option value="myntra">Myntra</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 flex gap-6 h-[calc(100vh-88px)]">
        {/* Sidebar */}
        <aside className="w-80 bg-black/30 backdrop-blur-sm rounded-2xl border border-blue-500/30 p-6 overflow-y-auto">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5 text-blue-400" />
            Catalog Manager
          </h2>

          <div className="space-y-4">
            <div className="bg-gray-800/50 rounded-xl p-4 border border-blue-500/20">
              <label className="block text-sm font-medium mb-2 text-gray-300">
                Upload Catalog Template
              </label>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => handleFileUpload(e, 'catalog')}
                className="hidden"
                id="catalog-upload"
              />
              <label
                htmlFor="catalog-upload"
                className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                Choose File
              </label>
              {catalogData.length > 0 && (
                <p className="text-xs text-green-400 mt-2">
                  ✓ {catalogData.length} rows loaded
                </p>
              )}
            </div>

            <div className="bg-gray-800/50 rounded-xl p-4 border border-blue-500/20">
              <label className="block text-sm font-medium mb-2 text-gray-300">
                Upload Raw Product Data
              </label>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => handleFileUpload(e, 'raw')}
                className="hidden"
                id="raw-upload"
              />
              <label
                htmlFor="raw-upload"
                className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                Choose File
              </label>
              {rawData.length > 0 && (
                <p className="text-xs text-green-400 mt-2">
                  ✓ {rawData.length} items loaded
                </p>
              )}
            </div>

            <button
              onClick={processCatalogData}
              disabled={isProcessing || catalogData.length === 0 || rawData.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Settings className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
              {isProcessing ? 'Processing...' : 'Process Catalog'}
            </button>

            <button
              onClick={downloadCatalog}
              disabled={catalogData.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 hover:bg-green-700 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Catalog
            </button>
          </div>

          <div className="mt-6 p-4 bg-blue-900/20 rounded-xl border border-blue-500/30">
            <h3 className="text-sm font-semibold mb-2 text-blue-300">Quick Actions</h3>
            <ul className="text-xs text-gray-400 space-y-1">
              <li>• Ask me to check your catalogs</li>
              <li>• Request product recommendations</li>
              <li>• Get platform-specific tips</li>
              <li>• Schedule listing updates</li>
            </ul>
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col bg-black/30 backdrop-blur-sm rounded-2xl border border-blue-500/30 overflow-hidden">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-800 text-gray-100 border border-blue-500/30'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <span className="text-xs opacity-50 mt-1 block">
                    {msg.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex justify-start">
                <div className="bg-gray-800 border border-blue-500/30 rounded-2xl px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-blue-500/30 bg-gray-900/50 p-4">
            <div className="flex items-end gap-3">
              <button
                onClick={toggleListening}
                className={`p-3 rounded-xl transition-all ${
                  isListening
                    ? 'bg-red-600 hover:bg-red-700 animate-pulse'
                    : 'bg-gray-800 hover:bg-gray-700 border border-blue-500/30'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type or speak your message..."
                className="flex-1 bg-gray-800 border border-blue-500/30 rounded-xl px-4 py-3 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-white placeholder-gray-500"
                rows={2}
              />

              <button
                onClick={handleSendMessage}
                disabled={!input.trim() || isProcessing}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Send
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
