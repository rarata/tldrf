import React, {useState, useEffect} from 'react'
import { parse, TldrfNode } from '../../core/src/index'

interface ViewerSettings {
  showHeaderNumbers: boolean
  showParentWhenExpanded: boolean
  displayMode: 'paragraph' | 'bullets'
  colorHierarchy: boolean
}

function TextWithParentheticals({ text }: { text: string }) {
  const [expandedParens, setExpandedParens] = useState<Set<number>>(new Set())
  
  const parts = text.split(/(\([^)]*\))/)
  
  const toggleParenthetical = (index: number) => {
    setExpandedParens(prev => {
      const newSet = new Set(prev)
      if (newSet.has(index)) {
        newSet.delete(index)
      } else {
        newSet.add(index)
      }
      return newSet
    })
  }
  
  return (
    <span className="text-content">
      {parts.map((part, index) => {
        if (part.startsWith('(') && part.endsWith(')')) {
          const isExpanded = expandedParens.has(index)
          return (
            <span key={index} className="parenthetical">
              <button 
                className="paren-toggle" 
                onClick={() => toggleParenthetical(index)}
                aria-label="Toggle parenthetical"
              >
                {isExpanded ? '▾' : '▸'}
              </button>
              {isExpanded ? (
                <span className="paren-content">{part}</span>
              ) : (
                <span className="paren-indicator">(...)</span>
              )}
            </span>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </span>
  )
}

// Global state for expand/collapse all functionality
const ExpandCollapseContext = React.createContext<{
  expandAll: boolean
  setExpandAll: (expand: boolean) => void
}>({
  expandAll: false,
  setExpandAll: () => {}
})

function NodeView({node, level=0, settings}: {node:TldrfNode, level?:number, settings: ViewerSettings}) {
  const [open, setOpen] = useState(false)
  const hasChildren = node.children && node.children.length>0
  const isTitle = node.metadata?.type === 'title'
  
  // Use global expand/collapse state
  const { expandAll } = React.useContext(ExpandCollapseContext)
  
  // Sync local state with global expand/collapse
  React.useEffect(() => {
    if (hasChildren) {
      setOpen(expandAll)
    }
  }, [expandAll, hasChildren])
  
  // Get color for hierarchy level
  const getLevelColor = (level: number) => {
    const colors = [
      '#2563eb', // Level 0: Blue
      '#dc2626', // Level 1: Red  
      '#16a34a', // Level 2: Green
      '#9333ea', // Level 3: Purple
      '#ea580c', // Level 4: Orange
      '#0891b2', // Level 5: Cyan
      '#e11d48', // Level 6: Pink
      '#65a30d', // Level 7: Lime
    ]
    return colors[level % colors.length]
  }
  
  const levelColor = settings.colorHierarchy && !isTitle ? getLevelColor(level) : undefined
  
  // Determine text decoration based on whether this node has children
  const getTextDecoration = () => {
    if (isTitle) return 'none'
    if (hasChildren) return 'underline'
    return 'none'
  }
  
  if (settings.displayMode === 'paragraph' && !isTitle) {
    // Paragraph mode: render inline content
    return (
      <span className={`node paragraph-mode ${hasChildren ? 'has-children' : ''}`}>
        {hasChildren && (
          <button className="toggle" onClick={()=>setOpen(!open)} aria-label="toggle">
            {open? '▾' : '▸'}
          </button>
        )}
        {(!open || settings.showParentWhenExpanded) && (
          <span className="node-text" style={{fontSize: `${Math.max(0.9, 1.2 - level * 0.1)}em`, color: levelColor, textDecoration: getTextDecoration()}}>
            {node.level && settings.showHeaderNumbers && (
              <span className="level-number">{node.level.join('.')}.</span>
            )}
            <TextWithParentheticals text={node.text || ''} />
          </span>
        )}
        {hasChildren && open && (
          <span className="children">
            {node.children!.map((c, i)=> <NodeView key={c.id || i} node={c} level={level+1} settings={settings} />)}
          </span>
        )}
        {' '} {/* Add space between sentences */}
      </span>
    )
  }
  
  // Bullets mode or title: render as block elements
  return (
    <div className={`node ${isTitle ? 'title-node' : ''} bullets-mode`}>
      {hasChildren && !isTitle && (
        <button className="toggle" onClick={()=>setOpen(!open)} aria-label="toggle">
          {open? '▾' : '▸'}
        </button>
      )}
      {(!open || settings.showParentWhenExpanded) && (
        <div className="node-text" style={{fontSize: isTitle ? '1.5em' : `${Math.max(0.9, 1.2 - level * 0.1)}em`, color: levelColor, textDecoration: getTextDecoration()}}>
          {node.level && !isTitle && settings.showHeaderNumbers && (
            <span className="level-number">{node.level.join('.')}.</span>
          )}
          <TextWithParentheticals text={node.text || ''} />
        </div>
      )}
      {hasChildren && open && (
        <div className="children">
          {node.children!.map((c, i)=> <NodeView key={c.id || i} node={c} level={level+1} settings={settings} />)}
        </div>
      )}
    </div>
  )
}

export default function App(){
  const [settings, setSettings] = useState<ViewerSettings>({
    showHeaderNumbers: false,
    showParentWhenExpanded: false,
    displayMode: 'paragraph',
    colorHierarchy: false
  })
  
  const [expandAll, setExpandAll] = useState(false)
  
  const [sampleText, setSampleText] = useState<string>('')
  const [nodes, setNodes] = useState<TldrfNode[]>([])
  
  // Load sample text from file
  useEffect(() => {
    const loadSampleFile = async () => {
      console.log('Attempting to load sample.tldrf...')
      
      try {
        // Try to load from public directory
        const response = await fetch('/sample.tldrf')
        console.log('Fetch response status:', response.status)
        
        if (response.ok) {
          const text = await response.text()
          console.log('Successfully loaded sample.tldrf, length:', text.length)
          setSampleText(text)
          setNodes(parse(text))
          return
        } else {
          console.log('Response not ok:', response.statusText)
        }
      } catch (error) {
        console.error('Error loading /sample.tldrf:', error)
      }
      
      // Fallback to hardcoded text
      console.log('Using fallback text...')
      const fallbackText = `Title: TLDRF Example

1. The TLDRF format is a way to organize information in a hierarchical structure.
1.1. TLDRF stands for "Too Long; Didn't Read Format".
1.2. The heirarchical structure of this format is indicated by x.y.z notation (with an arbitrary number of levels).
1.3. Each level is separated by a period.
1.4. The root level is 1.
1.5. The order that the levels appear in the file is irrelevant, only the hierarchy is important.
1.5.2. The underlying text representation does not need to have a specific order, just no duplicates.
1.5.1. The viewer will display the elements in order of their number.
2. This format can be used to display information at a reader's desired depth.
2.1. The reader can view each node of information at a selected level of depth, and expand or contract it.
2.2. This offers a more flexible way to display information than traditional linear text, where summaries are often far away from the details.
3. Beyond pure hierarchical structure, this format allows parenthetical information (such as this clause) to be hidden and shown.`
      setSampleText(fallbackText)
      setNodes(parse(fallbackText))
    }
    
    loadSampleFile()
  }, [])
  
  return (
    <ExpandCollapseContext.Provider value={{ expandAll, setExpandAll }}>
      <div className="app">
        <h1>tldrf Viewer Demo</h1>
        
        <div className="controls">
          <label className="control-item">
            <input 
              type="checkbox" 
              checked={settings.showHeaderNumbers}
              onChange={(e) => setSettings(prev => ({...prev, showHeaderNumbers: e.target.checked}))}
            />
            Show Header Numbers
          </label>
          
          <label className="control-item">
            <input 
              type="checkbox" 
              checked={settings.showParentWhenExpanded}
              onChange={(e) => setSettings(prev => ({...prev, showParentWhenExpanded: e.target.checked}))}
            />
            Show Parent When Expanded
          </label>
          
          <label className="control-item">
            <input 
              type="checkbox" 
              checked={settings.colorHierarchy}
              onChange={(e) => setSettings(prev => ({...prev, colorHierarchy: e.target.checked}))}
            />
            Color Hierarchy
          </label>
          
          <div className="control-item">
            <label>Display Mode:</label>
            <select 
              value={settings.displayMode}
              onChange={(e) => setSettings(prev => ({...prev, displayMode: e.target.value as 'paragraph' | 'bullets'}))}
            >
              <option value="paragraph">Paragraph</option>
              <option value="bullets">Bullets</option>
            </select>
          </div>
          
          <div className="control-item expand-collapse-buttons">
            <button 
              className="expand-all-btn"
              onClick={() => setExpandAll(true)}
            >
              Expand All
            </button>
            <button 
              className="collapse-all-btn"
              onClick={() => setExpandAll(false)}
            >
              Collapse All
            </button>
          </div>
        </div>
        
        {settings.colorHierarchy && (
          <div className="color-legend">
            <h4>Color Legend:</h4>
            <div className="legend-items">
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#2563eb'}}></span> Level 1</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#dc2626'}}></span> Level 1.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#16a34a'}}></span> Level 1.x.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#9333ea'}}></span> Level 1.x.x.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#ea580c'}}></span> Level 1.x.x.x.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#0891b2'}}></span> Level 1.x.x.x.x.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#e11d48'}}></span> Level 1.x.x.x.x.x.x</div>
              <div className="legend-item"><span className="legend-color" style={{backgroundColor: '#65a30d'}}></span> Level 1.x.x.x.x.x.x.x</div>
            </div>
          </div>
        )}
        
        <div className="viewer">
          {nodes.map((n, i)=> <NodeView key={n.id || i} node={n} settings={settings} />)}
        </div>
      </div>
    </ExpandCollapseContext.Provider>
  )
}
