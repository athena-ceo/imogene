/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

/**
 * @author Harley Davis
 *
 */
public class FilterClass extends GeneClass {
	
	public FilterClass() {
		super(1, 1, "filter", "Filters multiple colors");
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		return gene.getArg(0).eval(x, y);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int[], int, int, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width,
			int height) {
		gene.evalARGB(argb, x, y, width, height);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		gene.evalQuat(quat, x, y, width, height);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Filter(1, this);
	}

	
}
