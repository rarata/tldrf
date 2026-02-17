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
  
  // Check if this is the new TLDRF format with {tldrf} markers
  const tldrfStartIndex = lines.findIndex(line => line.trim() === '{tldrf}');
  const tldrfEndIndex = lines.findIndex(line => line.trim() === '{/tldrf}');
  
  if (tldrfStartIndex !== -1 && tldrfEndIndex !== -1) {
    // New format: parse between {tldrf} and {/tldrf}
    return parseNewTldrfFormat(lines.slice(tldrfStartIndex + 1, tldrfEndIndex));
  } else {
    // Legacy format: use existing parser
    return parseLegacyFormat(lines);
  }
}

function parseNewTldrfFormat(lines: string[]): TldrfNode[] {
  console.log('Parsing new TLDRF format with lines:', lines);
  const root: TldrfNode[] = [];
  const nodeMap = new Map<string, TldrfNode>();
  const statementStack: string[][] = []; // Track statement IDs by level
  
  // Find title
  const titleLine = lines.find(line => line.trim().startsWith('Title:'));
  if (titleLine) {
    const titleNode: TldrfNode = {
      id: 'title',
      text: titleLine.substring(6).trim(),
      level: [0],
      metadata: { type: 'title' }
    };
    root.push(titleNode);
  }
  
  // Parse statements and elaborations
  let statementId = 1;
  
  // First pass: collect all statements with their levels
  const statements: Array<{content: string, level: number, originalIndex: number}> = [];
  
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (!line || line.startsWith('Title:')) continue;
    
    if (line.startsWith('> ')) {
      // Statement - determine level by counting leading spaces after '>'
      const content = line.substring(1).trim();
      const match = rawLine.match(/^(\s*)>/);
      const leadingSpaces = match ? match[1].length : 0;
      const level = Math.floor(leadingSpaces / 2); // 2 spaces = 1 level deeper
      
      console.log(`Found statement: "${content}" at level ${level} (original index: ${i}), leading spaces: ${leadingSpaces}, rawLine: "${rawLine}"`);
      statements.push({ content, level, originalIndex: i });
    }
  }
  
  // Sort statements by original index to maintain document order
  statements.sort((a, b) => a.originalIndex - b.originalIndex);
  
  // Second pass: build hierarchy
  for (const statement of statements) {
    const node: TldrfNode = {
      id: statementId.toString(),
      text: statement.content,
      level: [statement.level + 1], // Start from level 1
      children: []
    };
    
    nodeMap.set(node.id!, node);
    
    // Find parent by looking up the stack for the most recent statement at a higher level
    let parentId = null;
    for (let i = statement.level - 1; i >= 0; i--) {
      if (statementStack[i] && statementStack[i]!.length > 0) {
        parentId = statementStack[i]![statementStack[i]!.length - 1];
        console.log(`Looking for parent of level ${statement.level}: checking level ${i}, found parent: ${parentId}`);
        break;
      }
    }
    
    if (parentId) {
        const parent = nodeMap.get(parentId);
        if (parent) {
          parent.children = parent.children || [];
          parent.children.push(node);
          console.log(`Attached "${statement.content}" as child of parent "${parent.text}", parent now has ${parent.children?.length || 0} children`);
        } else {
          root.push(node);
          console.log(`No parent found for "${statement.content}", adding to root`);
        }
      } else {
        root.push(node);
        console.log(`No parent needed for "${statement.content}" (level 0), adding to root`);
      }
    
    // Add this statement to the appropriate level in the stack
    if (!statementStack[statement.level]) {
      statementStack[statement.level] = [];
    }
    statementStack[statement.level]!.push(statementId.toString());
    
    statementId++;
  }
  
  // Third pass: handle elaborations
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    
    if (line.startsWith('- ')) {
      // Elaboration - treat like parenthetical
      const content = line.substring(1).trim();
      
      console.log(`Found elaboration: "${content}"`);
      
      // Find the most recent statement BEFORE this elaboration (not just any statement)
      let lastStatementId = null;
      let lastStatementLevel = -1;
      
      for (let k = statementStack.length - 1; k >= 0; k--) {
        if (statementStack[k] && statementStack[k]!.length > 0) {
          const candidateStatementId = statementStack[k]![statementStack[k]!.length - 1];
          const candidateNode = nodeMap.get(candidateStatementId);
          
          if (candidateNode && candidateNode.level && candidateNode.level[0] < lastStatementLevel) {
            lastStatementId = candidateStatementId;
            lastStatementLevel = candidateNode.level[0];
            console.log(`Found better parent candidate: level ${lastStatementLevel}, id: ${lastStatementId}`);
            break;
          }
        }
      }
      
      if (lastStatementId) {
        const parent = nodeMap.get(lastStatementId);
        
        if (parent) {
          // Add elaboration as a special child with elaboration metadata
          const elaborationNode: TldrfNode = {
            id: `${lastStatementId}-elab-${parent.children?.length || 0}`,
            text: content,
            level: [...(parent.level || []), 999], // Special level for elaborations
            metadata: { type: 'elaboration' }
          };
          
          parent.children = parent.children || [];
          parent.children.push(elaborationNode);
          console.log(`Attached elaboration "${content}" to parent "${parent.text}" (parent: "${lastStatementId}")`);
        } else {
          console.log(`No parent found for elaboration "${content}"`);
        }
      } else {
        console.log(`No parent found for elaboration "${content}"`);
      }
    } else if (!line.startsWith('> ') && !line.startsWith('- ') && !line.startsWith('Title:')) {
      console.log(`Skipping non-statement line: "${rawLine}"`);
    }
  }
  
  return sortNodesHierarchically(root);
}

function parseLegacyFormat(lines: string[]): TldrfNode[] {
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
