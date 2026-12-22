/**
 * 
 */
package com.mothra.imogene;

/**
 * @author D_HARLEY
 *
 */
public class CConstant extends GeneClass {
	
	public CConstant() {
		super(0, 0, "Constant", "Constant value");
	}
	
	@Override
	public void initializeRandom(Gene gene) throws ImoException {
		GConstant cgene;
		if (gene.getGeneClass() != this) throw new ImoException("Wrong gene class!");
		cgene = (GConstant)gene;
		cgene.setData(Util.rnd(0, 100));
	}

	@Override
	public int eval(Gene gene, int x, int y) {
		GConstant cgene = (GConstant)gene;
		return cgene.getData();
	}

	@Override
	public Gene makeGene() {
		GConstant res = new GConstant();
		res.initialize(0, this);
		return res;
	}

}
