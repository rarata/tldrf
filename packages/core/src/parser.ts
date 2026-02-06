export interface TldrfNode {
  id?: string;
  text?: string;
  level?: number[];
  children?: TldrfNode[];
  metadata?: { [k: string]: any };
}

export function parse(text: string): TldrfNode[] {
  const lines = text.split(/\r?\n/);
  const root: TldrfNode[] = [];
  const nodeMap = new Map<string, TldrfNode>();

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    // Handle title lines (e.g., "Title: TLDRF Example")
    if (line.startsWith('Title:')) {
      const titleNode: TldrfNode = {
        id: 'title',
        text: line.substring(6).trim(),
        level: [0],
        metadata: { type: 'title' }
      };
      root.push(titleNode);
      continue;
    }

    // Handle hierarchical numbering (e.g., "1.2.3. Text content")
    const numberingMatch = line.match(/^(\d+(?:\.\d+)*)\.\s*(.+)$/);
    if (numberingMatch) {
      const [, levelStr, text] = numberingMatch;
      const levels = levelStr.split('.').map(n => parseInt(n, 10));
      const levelKey = levels.join('.');
      
      const node: TldrfNode = {
        id: levelKey,
        text: text.trim(),
        level: levels
      };

      nodeMap.set(levelKey, node);

      // Find parent and add this node as child
      const parentLevels = levels.slice(0, -1);
      if (parentLevels.length > 0) {
        const parentKey = parentLevels.join('.');
        const parent = nodeMap.get(parentKey);
        if (parent) {
          parent.children = parent.children || [];
          parent.children.push(node);
        } else {
          // If parent doesn't exist yet, add to root for now
          root.push(node);
        }
      } else {
        // Root level node
        root.push(node);
      }
    }
  }

  // Sort nodes hierarchically
  return sortNodesHierarchically(root);
}

function sortNodesHierarchically(nodes: TldrfNode[]): TldrfNode[] {
  // Separate title from content nodes
  const titleNode = nodes.find(n => n.metadata?.type === 'title');
  const contentNodes = nodes.filter(n => n.metadata?.type !== 'title');
  
  // Sort content nodes by their level array
  const sortedContent = contentNodes.sort((a, b) => {
    const aLevel = a.level || [];
    const bLevel = b.level || [];
    
    // Compare level arrays element by element
    const maxLength = Math.max(aLevel.length, bLevel.length);
    for (let i = 0; i < maxLength; i++) {
      const aVal = aLevel[i] || 0;
      const bVal = bLevel[i] || 0;
      
      if (aVal !== bVal) {
        return aVal - bVal;
      }
    }
    
    // If levels are identical, maintain original order or sort by text
    return 0;
  });
  
  // Recursively sort children
  sortedContent.forEach(node => {
    if (node.children && node.children.length > 0) {
      node.children = sortNodesHierarchically(node.children);
    }
  });
  
  // Return title first, then sorted content
  return titleNode ? [titleNode, ...sortedContent] : sortedContent;
}

export function serialize(nodes: TldrfNode[]): string {
  const lines: string[] = [];
  
  function serializeNode(node: TldrfNode): void {
    if (node.metadata?.type === 'title') {
      lines.push(`Title: ${node.text}`);
    } else if (node.level && node.text) {
      const levelStr = node.level.join('.');
      lines.push(`${levelStr}. ${node.text}`);
    }
    
    if (node.children) {
      for (const child of node.children) {
        serializeNode(child);
      }
    }
  }
  
  for (const node of nodes) {
    serializeNode(node);
  }
  
  return lines.join('\n');
}

export function render(nodes: TldrfNode[], depth = Infinity): string {
  function renderNode(n: TldrfNode, level = 0): string {
    const hasChildren = (n.children && n.children.length > 0) && level < depth;
    const levelDisplay = n.level ? n.level.join('.') : '';
    const prefix = n.metadata?.type === 'title' ? '' : `${levelDisplay}. `;
    
    const childrenHtml = hasChildren ? `<ul>${n.children!.map(c => `<li>${renderNode(c, level+1)}</li>`).join('')}</ul>` : '';
    return `<div class="tldrf-node"><div class="tldrf-text">${escapeHtml(prefix + (n.text || ''))}</div>${childrenHtml}</div>`;
  }
  return `<div class="tldrf-root">${nodes.map(n => renderNode(n)).join('')}</div>`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
