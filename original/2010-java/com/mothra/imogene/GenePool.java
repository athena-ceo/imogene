/**
 * 
 */
package com.mothra.imogene;

import com.mothra.imogene.geneclass.*;

/**
 * Represents a table of gene classes to be used for an evolution.   Maps a gene class
 * to its weight.
 * 
 * @author Harley Davis
 *
 */
public class GenePool {

	private Pool<GeneClass> _pool;
	private Pool<GeneClass> _terminalPool;
	
	public int getWeight(GeneClass gc) { return _pool.getWeight(gc); }
	
	public void add(GeneClass gc, int value) {
		_pool.add(gc, value);
		if (gc.isTerminal()){
			_terminalPool.add(gc, value);
		}
	}
	
	/**
	 *  Choose a gene class at random from the pools, based on their weights.
	 * @param terminal  If true, only select terminal classes
	 * @return a GeneClass to use.
	 */
	public GeneClass select(boolean terminal) {
		GeneClass result = null;
		if (terminal) {
			result = _terminalPool.select();
		} else {
			result = _pool.select();
		}
		if (result == null) {
			System.out.println("*** GenePool.select:  No gene class?? terminal = " + terminal);
		}
		return result;
	}
	
	public GenePool() {
		_pool = new Pool<GeneClass>();
		_terminalPool = new Pool<GeneClass>();
	}
	
	public int sizeTerminals() {
		return _terminalPool.size();
	}
	
	public int size() {
		return _pool.size();
	}
}

