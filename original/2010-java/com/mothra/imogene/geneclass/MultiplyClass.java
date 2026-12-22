/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 *
 */
public class MultiplyClass extends GeneClass {

	public MultiplyClass() {
		super(2, 2, "*", "multiplies its arguments");
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		int result = 0;
		int nArgs = gene.getNArgs();
		for (int i = 0; i < nArgs; i++) {
			Gene g = gene.getArg(i);
			result = result * g.eval(x, y);
		}
		return result;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int[], int, int, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width,
			int height) {
		int a = 1;
		int r = 1;
		int g = 1;
		int b = 1;
		int nArgs = gene.getNArgs();
		final int maxInput = GeneClass.MAX_ARGB * GeneClass.MAX_ARGB;
		for (int i = 0; i < nArgs; i++) {
			Gene arg = gene.getArg(i);
			arg.evalARGB(argb, x, y, width, height);
			r = Util.scale(argb[0] * r, maxInput, GeneClass.MAX_ARGB);
			g = Util.scale(argb[1] * g, maxInput, GeneClass.MAX_ARGB);
			b = Util.scale(argb[2] * b, maxInput, GeneClass.MAX_ARGB);
			a = Util.scale(argb[3] * a, maxInput, GeneClass.MAX_ARGB);
		}
		argb[0] = r;
		argb[1] = g;
		argb[2] = b;
		argb[3] = a;
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		Quat4d q2 = new Quat4d();
		gene.getArg(0).evalQuat(q2, x, y, width, height);
		quat.mul(q2);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		// TODO:  multiple arguments would go here
		return new Multiply(2, this);
	}

	

}
