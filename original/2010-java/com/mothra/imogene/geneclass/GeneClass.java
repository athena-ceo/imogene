package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;
import java.awt.image.WritableRaster;
import java.util.*;
import com.mothra.imogene.*;
import javax.vecmath.*;

/**
 * A type of gene.
 * One instance per class of gene.   Each gene instance points to its class.
 * 
 * @author Harley Davis
 *
 */

public abstract class GeneClass {
	
	int _minArgs;
	int _maxArgs;
	String _name;
	String _description;
	boolean _terminal;
	
	public final static int MAX_ARGB = 255;
	public final static int VSIZE = 4; 
	
	/**
	 * @return the terminal
	 */
	public boolean isTerminal() {
		return _terminal;
	}

	/**
	 * @param terminal the terminal to set
	 */
	public void setTerminal(boolean terminal) {
		_terminal = terminal;
	}

	static final Map<String, GeneClass> _geneClasses = new HashMap<String, GeneClass>();
	static final ArrayList<GeneClass> _terminalGeneClasses = new ArrayList<GeneClass>();
	
	// Initialize the gene down to at most the max depth.
	public void initializeRandom(Evolution evo, Gene gene, int depth, int maxDepth) {
		// If at maximum depth, all gene arguments must be terminals.
		// Otherwise, choose random genes from the pool & initialize them.
		for (int i = 0; i < gene.getNArgs(); i++) {
			GeneClass argGeneClass = evo.selectGeneClass(depth >= maxDepth);
			Gene arg = argGeneClass.makeGene();
			argGeneClass.initializeRandom(evo, arg, depth+1, maxDepth);
			gene.setArg(i, arg);
		}
	}
	
	/**
	 * Evaluate the gene at co-ordinate (x, y), return a scalar result
	 * TODO: Genericize idea of co-ordinates.
	 * TODO: Return result should be separate method depending on return type
	 * TODO: Multiple return types.
	 * 
	 * @param gene
	 * @param x
	 * @param y
	 * @return
	 */
	public int eval(Gene gene, int x, int y) {
		return gene.getArg(0).eval(x, y);
	}
	
	/**
	 * @param gene
	 * @param argb An int[] with alpha, red, green, blue values from 0 - 255 (one byte), to be filled by the method.
	 * @param x
	 * @param y
	 * @param width maximum X, for scaling
	 * @param height maximum Y, for scaling
	 * @return 
	 */
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width, int height) {
		// do nothing by default, so we don't need to implement in all classes.
		for (int i = 0; i < gene.getNArgs(); i++) {
			Gene arg = gene.getArg(i);
			arg.evalARGB(argb, x, y, width, height);
		}
	}
	
	/**
	 * Evaluate gene using quaternions...
	 * @param gene
	 * @param quat
	 * @param x
	 * @param y
	 * @param width
	 * @param height
	 */
	public void evalQuat(Gene gene, Quat4d quat, double x, double y, double width, double height) {
		for (int i = 0; i < gene.getNArgs(); i++) {
			Gene arg = gene.getArg(i);
			arg.evalQuat(quat, x, y, width, height);
		}
	}
	
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		WritableRaster raster = image.getRaster();
		int[] pixel = new int[VSIZE];
		for (int x = 0; x < width; x++) {
			for (int y = 0; y < height; y++) {
				gene.evalARGB(pixel, x, y, width, height);
				raster.setPixel(x, y, pixel);
			}
		}
	}
	
	public abstract Gene makeGene();
	public Gene copyGene(Gene g) {
		Gene result = makeGene();
		copyArgs(g, result);
		return result;
	}
	
	public int getMinArgs() { return _minArgs; }
	public int getMaxArgs() { return _maxArgs; }
	public String getName() { return _name; }
	public String getDescription() { return _description; }
	public void setName (String name) { _name = name; }
	public void setDescription (String des) { _description = des; }
	
	protected GeneClass(int minArgs, int maxArgs, String name, String des) {
		_minArgs = minArgs;
		_maxArgs = maxArgs;
		_name = name;
		_description = des;
		registerGeneClass(name, this);
		if (_maxArgs == 0) {
			_terminal = true;
		}
	}
	
	public static void registerGeneClass(String name, GeneClass geneclass) {
		_geneClasses.put(name, geneclass);
		if (geneclass.getMaxArgs() == 0) {
			_terminalGeneClasses.add(geneclass);
		}
	}
	
	public static GeneClass getGeneClass(String name) {
		return _geneClasses.get(name);
	}
	
	public static ArrayList<GeneClass> terminalGeneClasses() {
		return _terminalGeneClasses;
	}
	
	public void copyArgs(Gene from, Gene to) {
		if (from.getNArgs() > 0) {
			for (int i = 0; i < from.getNArgs(); i++) {
				to.setArg(i, from.getArg(i).copy());
			}
		}
	}

	

}
