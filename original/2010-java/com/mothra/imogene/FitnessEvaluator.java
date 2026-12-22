/**
 * 
 */
package com.mothra.imogene;

/**
 * @author Harley Davis
 *
 */
public abstract class FitnessEvaluator {
	/**
	 * Evaluate the fitness of an individual's genotype & return as an int.
	 * @param ind
	 * @return
	 */
	public abstract int evaluateFitness(Individual ind);
}
