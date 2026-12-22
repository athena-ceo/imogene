/**
 * 
 */
package com.mothra.imogene.reproducer;

import com.mothra.imogene.*;

/**
 * Reproduces individuals for new generation.
 * 
 * @author Harley Davis
 *
 */
public abstract class Reproducer {
	
	/**
	 * Initializes a new individual, including updating its parents if necessary.
	 * 
	 * @param newInd The new individual, provided by the evolution handler
	 * @param evolution The evolutionary context
	 * @param prev The previous generation, useful for selecting parents
	 */
	public abstract void reproduce(Individual newInd, Evolution evolution, Generation prev);
	
	public abstract String name();

}
