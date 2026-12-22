/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

/**
 * @author Harley Davis
 *
 */
public class SubClass extends GeneClass {
	
	public SubClass() {
		super(2, 2, "-", "subtracts arg2 from arg1");
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		int arg1 = gene.getArg(0).eval(x, y);
		int arg2 = gene.getArg(1).eval(x, y);
		return arg1 - arg2;
	}


	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int[], int, int, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width, int height) {
		int[] argb2 = new int[GeneClass.VSIZE];
		gene.getArg(0).evalARGB(argb, x, y, width, height);
		gene.getArg(1).evalARGB(argb2, x, y, width, height);
		for (int i = 0; i < GeneClass.VSIZE; i++) {
			argb[i] = Math.abs(argb[i] - argb2[i]);
		}
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		Quat4d arg2 = new Quat4d();
		gene.getArg(0).evalQuat(quat, x, y, width, height);
		gene.getArg(1).evalQuat(arg2, x, y, width, height);
		quat.sub(arg2);
		quat.absolute();
	}


	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Sub(2, this);
	}

	
}
