package com.mothra.imogene;

/**
 * 
 */

/**
 * @author Harley Davis
 *
 */
public class GPGenotype extends Genotype {
	
	GPNode _root;
	
	public GPGenotype(GPNode root) {
		_root = root;
	}
	
	public GPNode getRoot() {
		return _root;
	}

}
