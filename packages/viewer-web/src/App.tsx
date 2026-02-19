import React, {useState, useEffect} from 'react'
import { parse, TldrfNode } from '../../core/src/index'

interface ViewerSettings {
  showParentWhenExpanded: boolean
  displayMode: 'paragraph' | 'bullets'
  colorHierarchy: boolean
}

function TextWithElaborations({ text, isElaboration = false }: { text: string, isElaboration?: boolean }) {
  const [expandedElabs, setExpandedElabs] = useState<Set<number>>(new Set())
  
  // For elaborations, treat the entire text as toggleable content
  if (isElaboration) {
    const isExpanded = expandedElabs.has(0)
    
    return (
      <span className="text-content elaboration">
        <button 
          className="elab-toggle" 
          onClick={() => setExpandedElabs(prev => {
            const newSet = new Set(prev)
            if (newSet.has(0)) {
              newSet.delete(0)
            } else {
              newSet.add(0)
            }
            return newSet
          })}
          aria-label="Toggle elaboration"
        >
          {isExpanded ? '▾' : '▸'}
        </button>
        {isExpanded ? (
          <span className="elab-content">{text}</span>
        ) : (
          <span className="elab-indicator">(...)</span>
        )}
      </span>
    )
  }
  
  // For regular text, handle parentheticals as before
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
  const isElaboration = node.metadata?.type === 'elaboration'
  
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
    if (isTitle || isElaboration) return 'none'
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
            <TextWithElaborations text={node.text || ''} isElaboration={isElaboration} />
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
      <div className="bullet-content">
        {hasChildren && !isTitle && (
          <button className="toggle" onClick={()=>setOpen(!open)} aria-label="toggle">
            {open? '▾' : '▸'}
          </button>
        )}
        {(!open || settings.showParentWhenExpanded) && (
          <div className="node-text" style={{fontSize: isTitle ? '1.5em' : `${Math.max(0.9, 1.2 - level * 0.1)}em`, color: levelColor, textDecoration: getTextDecoration()}}>
            <TextWithElaborations text={node.text || ''} isElaboration={isElaboration} />
          </div>
        )}
      </div>
      {hasChildren && open && (
        <div className="children">
          {node.children!.map((c, i)=> <NodeView key={c.id || i} node={c} level={level+1} settings={settings} />)}
        </div>
      )}
    </div>
  )
}

// Function to determine the maximum level in the parsed nodes
const getMaxLevel = (nodes: TldrfNode[]): number => {
  let maxLevel = 0
  
  const traverse = (node: TldrfNode, level: number) => {
    if (node.metadata?.type !== 'title') {
      maxLevel = Math.max(maxLevel, level)
    }
    if (node.children) {
      node.children.forEach(child => traverse(child, level + 1))
    }
  }
  
  nodes.forEach(node => traverse(node, 0))
  return maxLevel
}

export default function App(){
  const [settings, setSettings] = useState<ViewerSettings>({
    showParentWhenExpanded: false,
    displayMode: 'paragraph',
    colorHierarchy: false
  })
  
  const [expandAll, setExpandAll] = useState(false)
  const [resetKey, setResetKey] = useState(0) // Key to force re-render of viewer
  
  const [sampleText, setSampleText] = useState<string>('')
  const [nodes, setNodes] = useState<TldrfNode[]>([])
  
  const handleExpandAll = () => {
    setExpandAll(true)
  }
  
  const handleCollapseAll = () => {
    setExpandAll(false)
    setResetKey(prev => prev + 1) // Force re-render to reset all local states
  }
  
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
      
      // Fallback to hardcoded text (using new format)
      console.log('Using fallback text...')
      const fallbackText = `{tldrf}
Title: TLDRF Example

> The TLDRF format is a way to organize information in a hierarchical structure.
  > TLDRF stands for "Too Long; Didn't Read Format".  It can be used to nest summaries and detailed content in a single document rather than the traditional linear writing approach where summaries and details are often far away from each other.
  > A block of tldrf text is denoted by the {tldrf} start and {/tldrf} end tags. ({tldrf} should be on its own line before the first line of TLDRF text.  {/tldrf} should be on its own line after the last line of TLDRF text.)
  > An optional title can be denoted in the first line with "Title: ".
  > Content is shown in heirarchical statements, which start with "- " and show heirarchy by indentation.  
    > Statements are the primary content of the document.  They are denoted by "- " and their heirarchy is denoted by indentation.  An indented statement is an "elaboration" of the parent statement.  The parent statement is a "summary" of its child elaborations.
  > Parenthetical content (termed "explanations") can also be expanded or collapsed in the tldrf viewer.
> This format can be used to display information at a reader's desired depth.
  > The reader can view each statement at a selected level of depth, from high-level summaries to detailed content.
  > This offers a more flexible way to display information than traditional linear text, where summaries are often far away from the details.
{/tldrf}`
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
              onClick={handleExpandAll}
            >
              Expand All
            </button>
            <button 
              className="collapse-all-btn"
              onClick={handleCollapseAll}
            >
              Collapse All
            </button>
          </div>
        </div>
        
        {settings.colorHierarchy && (
          <div className="color-legend">
            <h4>Color Legend:</h4>
            <div className="legend-items">
              {(() => {
                const maxLevel = getMaxLevel(nodes)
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
                
                return Array.from({ length: maxLevel + 1 }, (_, i) => (
                  <div key={i} className="legend-item">
                    <span className="legend-color" style={{backgroundColor: colors[i % colors.length]}}></span> 
                    Level {i + 1}
                  </div>
                ))
              })()}
            </div>
          </div>
        )}
        
        <div className="viewer" key={resetKey}>
          {nodes.map((n, i)=> <NodeView key={`${resetKey}-${n.id || i}`} node={n} settings={settings} />)}
        </div>
      </div>
    </ExpandCollapseContext.Provider>
  )
}
