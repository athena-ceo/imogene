/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;

import javax.vecmath.Quat4d;

/**
 * @author Harley Davis
 * 
 */
public class AddClass extends GeneClass {

	public AddClass() {
		// TODO: Extend to multiple arguments.
		super(2, 2, "+", "adds its arguments");
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass
	 * .Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		int result = 0;
		int nArgs = gene.getNArgs();
		for (int i = 0; i < nArgs; i++) {
			Gene g = gene.getArg(i);
			result += g.eval(x, y);
		}
		return result;
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		// TODO: multiple arguments would go here
		return new Add(2, this);
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass
	 * .Gene, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width,
			int height) {
		int a = 0;
		int r = 0;
		int g = 0;
		int b = 0;
		int nArgs = gene.getNArgs();
		for (int i = 0; i < nArgs; i++) {
			Gene arg = gene.getArg(i);
			arg.evalARGB(argb, x, y, width, height);
			a += argb[3] % GeneClass.MAX_ARGB;
			r += argb[0] % GeneClass.MAX_ARGB;
			g += argb[1] % GeneClass.MAX_ARGB;
			b += argb[2] % GeneClass.MAX_ARGB;
		}
		// int maxInput = GeneClass.MAX_ARGB * nArgs;
		argb[0] = r;
		argb[1] = g;
		argb[2] = b;
		argb[3] = a;
		// argb[0] = Util.scale(a, maxInput, GeneClass.MAX_ARGB);
		// argb[1] = Util.scale(r, maxInput, GeneClass.MAX_ARGB);
		// argb[2] = Util.scale(g, maxInput, GeneClass.MAX_ARGB);
		// argb[3] = Util.scale(b, maxInput, GeneClass.MAX_ARGB);
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass
	 * .Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		quat.set(0.0, 0.0, 0.0, 0.0);
		Quat4d q = new Quat4d();
		for (int i = 0; i < gene.getNArgs(); i++) {
			Gene g = gene.getArg(i);
			g.evalQuat(q, x, y, width, height);
			quat.add(q);
			if (quat.w > 1.0d)
				quat.w = quat.w - 1.0d;
			if (quat.x > 1.0d)
				quat.x = quat.x - 1.0d;
			if (quat.y > 1.0d)
				quat.y = quat.y - 1.0d;
			if (quat.z > 1.0d)
				quat.z = quat.z - 1.0d;
		}
	}
	
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		// Use some kind of image op to add together the args...
		
	}

}
