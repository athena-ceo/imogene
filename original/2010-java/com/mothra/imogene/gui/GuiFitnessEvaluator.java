/**
 * 
 */
package com.mothra.imogene.gui;

import com.mothra.imogene.*;

/**
 * @author Harley Davis
 *
 */
public class GuiFitnessEvaluator extends FitnessEvaluator {

	/**
	 * The GUI sets the fitness, just return it. 
	 * (non-Javadoc)
	 * @see com.mothra.imogene.FitnessEvaluator#evaluateFitness(com.mothra.imogene.Genotype)
	 */
	@Override
	public int evaluateFitness(Individual ind) {
		return ind.getFitness();	
	}

}
