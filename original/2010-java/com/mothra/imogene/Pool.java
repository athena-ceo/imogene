/**
 * 
 */
package com.mothra.imogene;

import java.util.*;

/**
 * @author Harley Davis
 *
 */
public class Pool<T> {
	
	private Map<T, Integer> _pool;
	private int _total = 0;
	
	public boolean add(T key, int weight) {
		boolean result = false;
		if (_pool.containsKey(key)) {
			_total = _total - _pool.get(key).intValue();
			result = true;
		}
		_pool.put(key, weight);
		_total += weight;
		return result;
	}
	
	public int getWeight(T key) {
		return _pool.get(key).intValue();
	}
	
	public int getTotal() {
		return _total;
	}
	
	public T select() {
		return Util.weightedRnd(_pool, _total-1);
	}
	
	public void clear() {
		_pool.clear();
		_total = 0;
	}
	
	public Pool() {
		_pool = new HashMap<T, Integer>();
		_total = 0;
	}

	/**
	 * @return
	 */
	public int size() {
		return _pool.size();
	}

}
