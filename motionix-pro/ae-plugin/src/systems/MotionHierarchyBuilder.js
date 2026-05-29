// MotionHierarchyBuilder - Builds parent-child motion hierarchies for coordinated animation
export class MotionHierarchyBuilder {
  constructor(plugin) {
    this.plugin = plugin
  }

  async initialize() {
    return this
  }

  build(plan, layerGraph) {
    const hierarchy = {
      root: null,
      groups: [],
      chains: []
    }
    if (layerGraph && layerGraph.nodes) {
      hierarchy.root = this._findRoot(layerGraph)
      hierarchy.groups = this._buildGroups(layerGraph)
      hierarchy.chains = this._buildChains(layerGraph)
    }
    hierarchy.motionGroups = this._assignMotionGroups(plan, hierarchy)
    return hierarchy
  }

  _findRoot(graph) {
    const hasParent = new Set()
    for (const edge of graph.edges || []) {
      hasParent.add(edge.to)
    }
    for (const node of graph.nodes || []) {
      if (!hasParent.has(node.index)) {
        return { index: node.index, name: node.name, depth: 0 }
      }
    }
    return null
  }

  _buildGroups(graph) {
    const visited = new Set()
    const groups = []
    for (const node of graph.nodes || []) {
      if (!visited.has(node.index)) {
        const group = this._traverseGroup(node, graph, visited)
        if (group.length > 0) groups.push(group)
      }
    }
    return groups
  }

  _traverseGroup(startNode, graph, visited) {
    const group = []
    const queue = [startNode]
    while (queue.length > 0) {
      const current = queue.shift()
      if (visited.has(current.index)) continue
      visited.add(current.index)
      group.push({ index: current.index, name: current.name })
      for (const edge of graph.edges || []) {
        if (edge.from === current.index) {
          const child = graph.nodes.find(n => n.index === edge.to)
          if (child) queue.push(child)
        }
      }
    }
    return group
  }

  _buildChains(graph) {
    const chains = []
    const visited = new Set()
    for (const node of graph.nodes || []) {
      if (!visited.has(node.index) && !node.hasParent) {
        const chain = []
        let current = node
        while (current) {
          visited.add(current.index)
          chain.push({ index: current.index, name: current.name })
          const edge = graph.edges?.find(e => e.from === current.index)
          current = edge ? graph.nodes.find(n => n.index === edge.to) : null
        }
        if (chain.length > 1) chains.push(chain)
      }
    }
    return chains
  }

  _assignMotionGroups(plan, hierarchy) {
    const groups = []
    if (hierarchy.chains.length > 0) {
      for (let i = 0; i < hierarchy.chains.length; i++) {
        groups.push(this._chainMotion(plan, hierarchy.chains[i], i))
      }
    } else if (hierarchy.groups.length > 0) {
      for (let i = 0; i < hierarchy.groups.length; i++) {
        groups.push(this._groupMotion(plan, hierarchy.groups[i], i))
      }
    }
    return groups
  }

  _chainMotion(plan, chain, index) {
    return {
      type: 'chain',
      chainIndex: index,
      layers: chain.map(c => c.index),
      progression: 'sequential',
      delayBetween: 0.1,
      behavior: plan.behaviors?.[0] || { type: 'fade_in' }
    }
  }

  _groupMotion(plan, group, index) {
    return {
      type: 'group',
      groupIndex: index,
      layers: group.map(m => m.index),
      progression: 'parallel',
      behavior: plan.behaviors?.[0] || { type: 'fade_in' }
    }
  }

  assignParentAnimation(compId, parentIndex, children) {
    const animation = {
      parentIndex,
      children,
      timing: {
        parentDuration: 1.0,
        childDelay: 0.1,
        childDuration: 0.8
      }
    }
    return animation
  }

  buildStaggerHierarchy(layerCount, strategy) {
    const strategies = {
      top_down: Array.from({ length: layerCount }, (_, i) => i),
      bottom_up: Array.from({ length: layerCount }, (_, i) => layerCount - 1 - i),
      center_out: this._centerOut(layerCount),
      alternating: this._alternating(layerCount)
    }
    return {
      order: strategies[strategy] || strategies.top_down,
      strategy: strategy || 'top_down'
    }
  }

  _centerOut(count) {
    const result = []
    const mid = Math.floor(count / 2)
    result.push(mid)
    for (let i = 1; i <= mid; i++) {
      if (mid - i >= 0) result.push(mid - i)
      if (mid + i < count) result.push(mid + i)
    }
    return result
  }

  _alternating(count) {
    const result = []
    let left = 0, right = count - 1
    while (left <= right) {
      if (left === right) result.push(left)
      else { result.push(left); result.push(right) }
      left++; right--
    }
    return result
  }

  destroy() {}
}
