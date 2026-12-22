/**
 * 
 */
package com.mothra.imogene;

import com.mothra.imogene.geneclass.*;

/**
 * @author Harley Davis
 *
 */
public class TestFitnessEvaluator extends FitnessEvaluator {

	private int _xMax = 10;
	private int _yMax = 10;
	
	/**
	 * Test fitness - best formula is x + y.
	 * @see com.mothra.imogene.FitnessEvaluator#evaluateFitness(com.mothra.imogene.Genotype)
	 */
	@Override
	public int evaluateFitness(Individual ind) {
		Genotype g = ind.getGenome();
		int res = 0;
		Gene root = g.getRoot();
		if (root == null) {
			System.out.println("*** evaluateFitness:  no root for " + g);
		} else {			
			// System.out.print("Evaluating fitness of " + g + "...");
			for (int x = 0; x < _xMax; x++)
				for (int y = 0; y < _yMax; y++) {
					int val = root.eval(x, y);
					int target = 2*x+y;
					int diff = Math.abs(target - val);
					if (diff < 5) res += 5 - diff;
					// res += Math.abs(val - target);
					// System.out.println(" " + x + ", " + y + " = " + val + " vs. " + target);
				}
			// res = Math.max(1, 100 - (res / (_xMax * _yMax)));
			// System.out.println(" = " + res);
		}
		return res;
	}

}
